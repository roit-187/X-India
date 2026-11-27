import { cookies } from 'next/headers';
import { API_URL, getSeller } from '@/lib/api';

const sessionCookie = 'portfolio_buyer_session';
const registrationCookie = 'portfolio_phone_verification';
const validSellerId = (value) => typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
const validPhone = (value) => typeof value === 'string' && /^[6-9]\d{9}$/.test(value);
const reasons = new Set(['spam', 'fake_details', 'harassment', 'copyright_issue', 'other']);

function reply(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function callBackend(request, path, { body, token } = {}) {
  const headers = { Accept: 'application/json' };
  const clientIp = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip');
  if (clientIp) headers['X-Forwarded-For'] = clientIp;
  const userAgent = request.headers.get('user-agent');
  if (userAgent) headers['User-Agent'] = userAgent;
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(API_URL + path, {
    method: body ? 'POST' : 'GET',
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    ...(body && { body: JSON.stringify(body) }),
  });
  return { response, data: await response.json() };
}

async function getStatus(request, token, sellerId) {
  if (!token) return { signedIn: false, saved: false };
  const { response, data } = await callBackend(request, '/api/manufacturer/saved/all', { token });
  if ([401, 403].includes(response.status)) return { signedIn: false, saved: false };
  if (!response.ok || !Array.isArray(data.manufacturers)) throw new Error('Could not load saved sellers.');
  return { signedIn: true, saved: data.manufacturers.some((seller) => String(seller._id || seller.id) === sellerId) };
}

function authError(response, data) {
  return reply({
    success: false,
    message: response.status >= 500 ? 'Phone sign-in is temporarily unavailable.' : data.message || 'Could not continue. Please try again.',
  }, response.status);
}

export async function GET(request) {
  const sellerId = request.nextUrl.searchParams.get('sellerId');
  if (!validSellerId(sellerId)) return reply({ success: false, message: 'Invalid seller.' }, 400);
  try {
    return reply({ success: true, ...await getStatus(request, cookies().get(sessionCookie)?.value, sellerId) });
  } catch {
    return reply({ success: false, message: 'Could not load the saved status.' }, 502);
  }
}

export async function POST(request) {
  let input;
  try {
    input = await request.json();
  } catch {
    return reply({ success: false, message: 'Invalid request.' }, 400);
  }
  if (!input || typeof input !== 'object') return reply({ success: false, message: 'Invalid request.' }, 400);

  const { action, sellerId, phone } = input;
  const cookieJar = cookies();
  const session = cookieJar.get(sessionCookie)?.value;
  const cookieOptions = {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/portfolio/seller-actions',
  };

  try {
    if (action === 'request-code') {
      if (!validPhone(phone)) return reply({ success: false, message: 'Enter a valid 10-digit Indian mobile number.' }, 400);
      const body = { phone, ...(input.sms === true && { channel: 'SMS', user_choice: true }) };
      const { response, data } = await callBackend(request, '/api/auth/send-phone-login-otp', { body });
      if (!response.ok || !data.success) return authError(response, data);
      return reply({ success: true, channel: data.channel, message: data.message });
    }

    if (action === 'verify-code' || action === 'register') {
      if (!validPhone(phone)) return reply({ success: false, message: 'Enter a valid mobile number.' }, 400);
      const registering = action === 'register';
      let path = '/api/auth/verify-phone-login-otp';
      let body = { phone, otp: input.code };
      if (registering) {
        const phoneVerificationToken = cookieJar.get(registrationCookie)?.value;
        const name = typeof input.name === 'string' ? input.name.trim() : '';
        const email = typeof input.email === 'string' ? input.email.trim() : '';
        if (!phoneVerificationToken) return reply({ success: false, message: 'Verify your phone again to continue.' }, 400);
        if (!name || name.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || input.accepted !== true) {
          return reply({ success: false, message: 'Enter your name and email, and accept the terms.' }, 400);
        }
        path = '/api/auth/register-buyer';
        body = { phone, firstName: name, email, phoneVerificationToken };
      } else if (typeof input.code !== 'string' || !/^\d{6}$/.test(input.code)) {
        return reply({ success: false, message: 'Enter the 6-digit verification code.' }, 400);
      }

      const { response, data } = await callBackend(request, path, { body });
      if (!response.ok || !data.success) return authError(response, data);
      if (!registering && data.isNewUser && data.phoneVerificationToken) {
        cookieJar.set(registrationCookie, data.phoneVerificationToken, { ...cookieOptions, maxAge: 30 * 60 });
        return reply({ success: true, registrationRequired: true });
      }
      const accessToken = data.accessToken || data.token;
      if (!accessToken) return reply({ success: false, message: 'Could not start your session.' }, 502);
      cookieJar.set(sessionCookie, accessToken, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 });
      cookieJar.set(registrationCookie, '', { ...cookieOptions, maxAge: 0 });
      return reply({ success: true });
    }

    if (!validSellerId(sellerId)) return reply({ success: false, message: 'Invalid seller.' }, 400);
    if (action === 'save') {
      if (typeof input.saved !== 'boolean') return reply({ success: false, message: 'Invalid saved status.' }, 400);
      const status = await getStatus(request, session, sellerId);
      if (!status.signedIn) return reply({ success: false, message: 'Sign in with your phone to save this seller.' }, 401);
      if (status.saved === input.saved) return reply({ success: true, saved: status.saved });
      const seller = await getSeller(sellerId);
      if (!seller || String(seller._id || seller.id) !== sellerId) return reply({ success: false, message: 'Seller unavailable.' }, 404);
      const { response, data } = await callBackend(request, '/api/manufacturer/' + sellerId + '/save', { token: session, body: {} });
      if (!response.ok || !data.success) return reply({ success: false, message: 'Could not update this saved seller.' }, response.status);
      return reply({ success: true, saved: data.saved === true });
    }

    if (action === 'report') {
      const description = typeof input.description === 'string' ? input.description.trim() : '';
      if (!reasons.has(input.reason) || description.length > 1500) {
        return reply({ success: false, message: 'Select a reason and keep the description under 1,500 characters.' }, 400);
      }
      const seller = await getSeller(sellerId);
      if (!seller || String(seller._id || seller.id) !== sellerId) return reply({ success: false, message: 'Seller unavailable.' }, 404);
      const { response, data } = await callBackend(request, '/api/reports', {
        token: session, body: { targetType: 'seller', targetId: sellerId, targetTitle: seller.name, reasonCategory: input.reason, description },
      });
      if (!response.ok || !data.success) return reply({ success: false, message: 'Could not submit the report. Please try again.' }, response.status);
      return reply({ success: true }, 201);
    }

    return reply({ success: false, message: 'Unknown action.' }, 400);
  } catch {
    return reply({ success: false, message: 'The service is temporarily unavailable. Please try again.' }, 502);
  }
}
