import { request, type Tokens } from './client';

export type User = {
  id: string;
  email: string;
  full_name: string;
  role: string;
  organization: { id: string; name: string } | null;
};

type Envelope<T> = { success: boolean; message: string; data: T };

export const login = (email: string, password: string) =>
  request<Envelope<{ user: User; tokens: Tokens }>>('/api/v1/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  }).then(result => result.data);

export const getMe = () =>
  request<Envelope<User>>('/api/v1/auth/me').then(result => result.data);
