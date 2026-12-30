import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import * as dialog from '../src/components/ConfirmDialog';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { setTokens } from '../src/api/client';
import { applicationProblem } from '../src/applying/format';
import { ApplyScreen } from '../src/screens/ApplyScreen';

const Stack = createNativeStackNavigator();
const MESSAGE = 'Hello, we would love to build this for you.';
const opp = {
  id: 'o1',
  title: 'Shop redesign',
  status: 'new',
  tags: [],
  url: null,
  analysis: { classification: { apply_emails: ['jobs@acme.example'] } },
};
let sent: any[];
let applyReply: () => { status: number; body: unknown };
let app: ReactTestRenderer.ReactTestRenderer;
let client: QueryClient;

const find = (testID: string) => app.root.findAllByProps({ testID })[0];
const settle = async (ready: () => boolean) => {
  for (let tries = 0; tries < 100 && !ready(); tries++) {
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(() => resolve(), 10));
    });
  }
  expect(ready()).toBe(true);
};
const press = (testID: string) => act(() => find(testID).props.onPress());

beforeEach(async () => {
  sent = [];
  applyReply = () => ({ status: 201, body: { id: 'a1' } });
  jest.spyOn(dialog, 'showMessage').mockImplementation(() => {});
  jest.spyOn(dialog, 'askToConfirm').mockImplementation(() => {});
  setTokens({ access_token: 'a', refresh_token: 'r' });
  (globalThis as any).fetch = jest.fn(async (url: string, init: any) => {
    let result: { status: number; body: unknown } = { status: 200, body: [] };
    if (url.endsWith('/apply/email')) {
      sent.push(JSON.parse(init.body));
      result = applyReply();
    } else if (url.endsWith('/opportunities/o1')) {
      result.body = opp;
    } else if (url.endsWith('/proposals')) {
      result.body = [{ id: 'p1', version: 1, body: MESSAGE }];
    } else if (url.endsWith('/resumes')) {
      result.body = [{ id: 'r1', name: 'Team CV', is_default: true }];
    } else if (url.endsWith('/apply/status')) {
      result.body = { smtp_configured: true, daily_cap: 20, sent_last_24h: 1 };
    }
    return {
      status: result.status,
      text: async () => JSON.stringify(result.body),
    };
  });
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  await act(async () => {
    app = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <NavigationContainer>
          <Stack.Navigator>
            <Stack.Screen
              name="Apply"
              component={ApplyScreen as any}
              initialParams={{ id: 'o1' }}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </QueryClientProvider>,
    );
  });
  await settle(() => find('apply-send')?.props.disabled === false);
});

afterEach(async () => {
  await act(async () => app.unmount());
  client.clear();
  jest.restoreAllMocks();
});

test('sends a real email only after the confirmation', async () => {
  press('apply-send');
  expect(sent).toEqual([]);
  const asked = dialog.askToConfirm as jest.Mock;
  const [title, detail, buttons] = asked.mock.calls[0];
  expect(title).toBe('Send this application?');
  expect(detail).toContain('jobs@acme.example');
  expect(detail).toContain('Team CV');

  act(() => buttons[1].onPress());
  await settle(() => sent.length > 0);
  expect(sent).toEqual([
    {
      to: 'jobs@acme.example',
      subject: 'Application: Shop redesign',
      body: MESSAGE,
      resume_id: 'r1',
      proposal_id: 'p1',
      dry_run: false,
    },
  ]);
});

test('a test never sends a real email', async () => {
  press('apply-test');
  await settle(() => sent.length > 0);
  expect(sent[0].dry_run).toBe(true);
});

test('a wrong address is caught before the confirmation', () => {
  act(() => find('apply-to').props.onChangeText('nobody'));
  press('apply-send');
  expect(dialog.askToConfirm).not.toHaveBeenCalled();
  expect(sent).toEqual([]);
});

test('a dropped connection does not claim the email failed', async () => {
  applyReply = () => {
    throw new TypeError('Network request failed');
  };
  press('apply-send');
  const alert = dialog.showMessage as jest.Mock;
  const asked = dialog.askToConfirm as jest.Mock;
  act(() => asked.mock.calls[0][2][1].onPress());
  await settle(() => alert.mock.calls.length > 0);
  expect(alert.mock.calls[0][0]).toBe('Not sure if it was sent');
});

test('checks an application before sending', () => {
  const good = { to: 'a@b.co', subject: 'Hello', body: MESSAGE };
  expect(applicationProblem(good)).toBeNull();
  expect(applicationProblem({ ...good, to: 'a@b' })).toMatch('email');
  expect(applicationProblem({ ...good, subject: 'Hi' })).toMatch('subject');
  expect(applicationProblem({ ...good, body: 'Short' })).toMatch('20');
});
