import { cookies } from 'next/headers';

const API_URL = process.env.SERVER_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export async function POST() {
  const jar = cookies();
  const resumeCredential = jar.get('admin_mobile_resume')?.value;
  if (!resumeCredential) return Response.json({ success: false, message: 'Sign in to the mobile admin app.' }, { status: 401 });

  try {
    const response = await fetch(`${API_URL}/api/v1/admin/mobile/resume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resumeCredential }),
      cache: 'no-store',
    });
    const data = await response.json();
    if (!response.ok || !data.token || !data.resumeCredential) {
      if (response.status === 401) jar.set('admin_mobile_resume', '', { path: '/api/auth', maxAge: 0 });
      return Response.json({ success: false, message: 'Unable to resume the admin session.' }, { status: response.ok ? 502 : response.status });
    }
    const secure = process.env.NODE_ENV === 'production';
    jar.set('admin_token', data.token, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 8 * 60 * 60 });
    jar.set('admin_mobile_resume', data.resumeCredential, {
      httpOnly: true, secure, sameSite: 'strict', path: '/api/auth', maxAge: data.resumeMaxAge,
    });
    return Response.json({ success: true });
  } catch {
    return Response.json({ success: false, message: 'Authentication service unavailable.' }, { status: 502 });
  }
}
