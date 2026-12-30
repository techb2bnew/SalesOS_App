import Clipboard from '@react-native-clipboard/clipboard';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Sparkles } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import { createCustomDraft } from '../api/drafts';
import {
  askSalesAgent,
  rewriteSalesText,
  startSalesAgent,
  type Lead,
  type SalesAgent,
} from '../api/leads';
import { Bullets } from '../components/Bullets';
import { KeyboardScreen } from '../components/KeyboardScreen';
import {
  AppText,
  Button,
  Card,
  Chip,
  Field,
  Loading,
  Message,
} from '../components/ui';
import { useFinderAction, useFinderLead } from '../crm/hooks';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';
import { DRAFTS } from './DraftsScreen';
import { showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'SalesAgent'>;

const TABS = [
  { key: 'email', label: 'Emails' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'script', label: 'Call' },
  { key: 'crm', label: 'Advice' },
  { key: 'chat', label: 'Ask' },
] as const;
type Tab = (typeof TABS)[number]['key'];

const EMAILS = [
  ['email_1', 'First email'],
  ['follow_up_1', 'Second email'],
  ['follow_up_2', 'Third email'],
  ['final_follow_up', 'Last email'],
] as const;
const LINKEDIN = [
  ['connection_request', 'Connection request'],
  ['first_message', 'First message'],
  ['second_message', 'Second message'],
  ['follow_up', 'Follow-up'],
] as const;
const WHATSAPP = [
  ['opening', 'First message'],
  ['follow_up', 'Follow-up'],
  ['reminder', 'Reminder'],
] as const;

function TextCard({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children?: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  return text ? (
    <Card style={styles.card}>
      <View style={styles.row}>
        <AppText variant="heading" style={styles.grow}>
          {title}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Copy ${title}`}
          hitSlop={14}
          onPress={() => {
            Clipboard.setString(text);
            setCopied(true);
          }}
        >
          {copied ? (
            <AppText variant="muted">Copied</AppText>
          ) : (
            <Copy size={18} color={colors.textMuted} />
          )}
        </Pressable>
      </View>
      <AppText selectable>{text}</AppText>
      {children}
    </Card>
  ) : null;
}

function Ask({ lead, agent }: { lead: Lead; agent: SalesAgent }) {
  const [text, setText] = useState('');
  const ask = useFinderAction(lead._id, () => askSalesAgent(lead._id, text));
  return (
    <>
      {agent.conversation_history?.map((message, index) => (
        <Card key={index} style={message.role === 'user' && styles.mine}>
          <AppText selectable>{message.content}</AppText>
        </Card>
      ))}
      <Field
        testID="agent-question"
        accessibilityLabel="Question about this lead"
        placeholder="How do I open the call?"
        value={text}
        onChangeText={setText}
        editable={!ask.isPending}
        multiline
      />
      <Button
        testID="agent-ask"
        label="Ask"
        loading={ask.isPending}
        disabled={!text.trim()}
        onPress={() =>
          ask.mutate(undefined, {
            onSuccess: () => setText(''),
            onError: e => showMessage('No answer', errorMessage(e)),
          })
        }
      />
    </>
  );
}

function Content({
  lead,
  agent,
  tab,
  navigation,
}: {
  lead: Lead;
  agent: SalesAgent;
  tab: Tab;
  navigation: Props['navigation'];
}) {
  const client = useQueryClient();
  const draft = useMutation({
    mutationFn: ({ subject, body }: { subject: string; body: string }) =>
      createCustomDraft({
        ...(lead.email ? { email: lead.email } : {}),
        company_name: lead.name,
        subject,
        body,
      }),
    onSuccess: created => {
      client.invalidateQueries({ queryKey: [DRAFTS] });
      navigation.navigate('Draft', { id: created.id });
    },
    onError: e => showMessage('Could not make a draft', errorMessage(e)),
  });
  const { call_script: call, crm_suggestions: advice } = agent;
  switch (tab) {
    case 'email':
      return EMAILS.map(([key, title]) => {
        const mail = agent.email_sequence?.[key];
        const body = mail
          ? [mail.body, mail.cta, mail.signature].filter(Boolean).join('\n\n')
          : '';
        return mail ? (
          <TextCard key={key} title={title} text={`${mail.subject}\n\n${body}`}>
            <Button
              secondary
              label="Make an email draft"
              loading={draft.isPending && draft.variables.body === body}
              disabled={draft.isPending}
              onPress={() => draft.mutate({ subject: mail.subject, body })}
            />
          </TextCard>
        ) : null;
      });
    case 'whatsapp':
      return WHATSAPP.map(([key, title]) => (
        <TextCard key={key} title={title} text={agent.whatsapp?.[key]} />
      ));
    case 'linkedin':
      return LINKEDIN.map(([key, title]) => (
        <TextCard key={key} title={title} text={agent.linkedin?.[key]} />
      ));
    case 'script':
      return call ? (
        <>
          <TextCard title="Opening" text={call.opening} />
          <Card style={styles.card}>
            <Bullets title="Ask them" items={call.discovery_questions} />
            <Bullets title="Their problems" items={call.pain_points} />
            <Bullets
              title="About competitors"
              items={call.competitor_talking_points}
            />
            {call.objection_handling?.map((item, index) => (
              <View key={index}>
                <AppText variant="label">If they say: {item.objection}</AppText>
                <AppText selectable>{item.response}</AppText>
              </View>
            ))}
          </Card>
          <TextCard title="Closing" text={call.closing} />
        </>
      ) : null;
    case 'crm':
      return advice ? (
        <Card style={styles.card}>
          {[
            ['Interest', advice.temperature],
            ['Priority', advice.priority],
            ['Best way to reach them', advice.best_outreach_channel],
            ['Best time', advice.best_contact_time],
            ['Chance to win', `${advice.conversion_probability}%`],
          ].map(([label, value]) => (
            <View key={label}>
              <AppText variant="label">{label}</AppText>
              <AppText>{value}</AppText>
            </View>
          ))}
        </Card>
      ) : null;
    default:
      return <Ask lead={lead} agent={agent} />;
  }
}

export function SalesAgentScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('email');
  const query = useFinderLead(id);
  const start = useFinderAction<unknown>(id, () => startSalesAgent(id));
  const rewrite = useFinderAction<unknown>(id, () => rewriteSalesText(id, tab));
  const lead = query.data;
  if (!lead) {
    return (
      <View style={styles.screen}>
        {query.isError ? (
          <Message
            title="Could not load this lead"
            detail={errorMessage(query.error)}
            actionLabel="Try again"
            onAction={() => query.refetch()}
          />
        ) : (
          <Loading />
        )}
      </View>
    );
  }
  const agent = lead.sales_agent;
  const running = lead.generation_status?.emails === 'running';
  return (
    <KeyboardScreen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <AppText variant="title">{lead.name}</AppText>
        {agent?.email_sequence ? (
          <>
            <View style={styles.wrap}>
              {TABS.map(({ key, label }) => (
                <Chip
                  key={key}
                  label={label}
                  selected={tab === key}
                  onPress={() => setTab(key)}
                />
              ))}
            </View>
            <Content
              lead={lead}
              agent={agent}
              tab={tab}
              navigation={navigation}
            />
            {tab === 'chat' ? null : (
              <Button
                secondary
                testID="agent-rewrite"
                label="Write these again"
                icon={<Sparkles size={18} color={colors.primaryText} />}
                loading={rewrite.isPending}
                onPress={() =>
                  rewrite.mutate(undefined, {
                    onError: e =>
                      showMessage('Could not write them', errorMessage(e)),
                  })
                }
              />
            )}
          </>
        ) : (
          <>
            <AppText variant="muted">
              {running
                ? 'The AI is writing. This page updates by itself, usually in a few minutes.'
                : 'The AI checks their website and competitors, then writes emails, WhatsApp and LinkedIn messages and a call script. Nothing is sent.'}
            </AppText>
            <Button
              secondary={running}
              testID="agent-start"
              label={running ? 'Start again' : 'Write everything'}
              icon={<Sparkles size={18} color="#FFFFFF" />}
              loading={start.isPending}
              onPress={() =>
                start.mutate(undefined, {
                  onError: e => showMessage('Could not start', errorMessage(e)),
                })
              }
            />
          </>
        )}
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 12 },
  card: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mine: { backgroundColor: colors.raised },
});
