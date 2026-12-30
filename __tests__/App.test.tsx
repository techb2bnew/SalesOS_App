/**
 * @format
 */

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import App from '../App';

const user = {
  id: 'u1',
  email: 'test@example.com',
  full_name: 'Test User',
  role: 'MANAGER',
  organization: null,
};
const json = (status: number, body: unknown) => ({
  status,
  text: async () => JSON.stringify(body),
});

test('logs in and shows Home', async () => {
  (globalThis as any).fetch = jest.fn(async (url: string, init: any) => {
    if (url.endsWith('/auth/login')) {
      return JSON.parse(init.body).password === 'right'
        ? json(200, {
            data: {
              user,
              tokens: { access_token: 'a', refresh_token: 'r' },
            },
          })
        : json(401, { detail: 'Invalid credentials' });
    }
    return json(200, { total: 0, limit: 25, offset: 0, items: [] });
  });
  let app!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    app = ReactTestRenderer.create(<App />);
  });
  const find = (testID: string) => app.root.findAllByProps({ testID })[0];
  const shows = (text: string) =>
    app.root.findAll(node => node.props.children === text).length > 0;
  const waitFor = async (ready: () => boolean) => {
    for (let tries = 0; tries < 100 && !ready(); tries++) {
      await act(async () => {
        await new Promise<void>(resolve => setTimeout(() => resolve(), 20));
      });
    }
    expect(ready()).toBe(true);
  };
  const submit = (password: string) => {
    act(() => {
      find('login-email').props.onChangeText('test@example.com');
      find('login-password').props.onChangeText(password);
    });
    act(() => {
      find('login-submit').props.onPress();
    });
  };

  await waitFor(() => !!find('login-email'));
  submit('wrong');
  await waitFor(() => shows('Invalid credentials'));

  submit('right');
  await waitFor(() => shows('Hi, Test'));
  expect(find('login-email')).toBeUndefined();

  await act(async () => app.unmount());
});
