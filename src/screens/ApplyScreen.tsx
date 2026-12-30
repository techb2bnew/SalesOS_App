import Clipboard from '@react-native-clipboard/clipboard';
import { useNavigation } from '@react-navigation/native';
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { CheckCircle2, Copy, ExternalLink, Send } from 'lucide-react-native';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Proposal } from '../api/applying';
import { ApiError, errorMessage } from '../api/client';
import type { Opportunity } from '../api/opportunities';
import { ApplicationRow } from '../applying/ApplicationRow';
import { applicationProblem } from '../applying/format';
import {
  useApplyByEmail,
  useApplyStatus,
  useMarkApplied,
  useOpportunityApplications,
  useProposals,
  useResumes,
} from '../applying/hooks';
import { KeyboardScreen } from '../components/KeyboardScreen';
import { isWebUrl, openUrl } from '../components/links';
import {
  AppText,
  Button,
  Card,
  Chip,
  Field,
  Loading,
  Message,
  Section,
} from '../components/ui';
import { useDiscardGuard } from '../components/useDiscardGuard';
import type { RootStackParamList } from '../navigation/types';
import { formatDate } from '../opportunities/format';
import { useOpportunity } from '../opportunities/hooks';
import { colors, tones } from '../theme';
import { askToConfirm, showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'Apply'>;

export function ApplyScreen({ route }: Props) {
  const { id, proposalId } = route.params;
  const opportunity = useOpportunity(id);
  const proposals = useProposals(id);
  if (opportunity.data && proposals.data) {
    const proposal =
      proposals.data.find(p => p.id === proposalId) ?? proposals.data[0];
    return <ApplyForm opp={opportunity.data} proposal={proposal} />;
  }
  const error = opportunity.error ?? proposals.error;
  return (
    <View style={styles.screen}>
      {error ? (
        <Message
          title="Could not load this page"
          detail={errorMessage(error)}
          actionLabel="Try again"
          onAction={() => {
            opportunity.refetch();
            proposals.refetch();
          }}
        />
      ) : (
        <Loading />
      )}
    </View>
  );
}

function ApplyForm({
  opp,
  proposal: latest,
}: {
  opp: Opportunity;
  proposal: Proposal | undefined;
}) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const status = useApplyStatus();
  const resumes = useResumes();
  const history = useOpportunityApplications(opp.id);
  const apply = useApplyByEmail(opp.id);
  const markApplied = useMarkApplied(opp.id);

  const emails = opp.analysis?.classification?.apply_emails ?? [];
  // The text below came from this version, even if a newer one appears later.
  const [proposal] = useState(latest);
  const [form, setForm] = useState({
    to: emails[0] ?? '',
    subject: `Application: ${opp.title}`.slice(0, 280),
    body: proposal?.body ?? '',
  });
  const [unsaved, setUnsaved] = useState(false);
  const [resumeId, setResumeId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useDiscardGuard(unsaved);

  const set = (patch: Partial<typeof form>) => {
    setForm(current => ({ ...current, ...patch }));
    setUnsaved(true);
    setProblem(null);
    setCopied(false);
  };

  const resume =
    resumes.data?.find(r => r.id === resumeId) ??
    resumes.data?.find(r => r.is_default);
  const applied = history.data?.find(
    a => a.status === 'sent' || a.status === 'applied',
  );
  const limitReached =
    !!status.data && status.data.sent_last_24h >= status.data.daily_cap;
  const busy = apply.isPending || markApplied.isPending;

  const submit = (dryRun: boolean) =>
    apply.mutate(
      {
        to: form.to.trim(),
        subject: form.subject.trim(),
        body: form.body,
        resume_id: resume?.id ?? null,
        proposal_id: proposal?.id ?? null,
        dry_run: dryRun,
      },
      {
        onSuccess: () => {
          setUnsaved(false);
          showMessage(
            dryRun ? 'Test saved' : 'Application sent',
            dryRun
              ? 'Nothing was sent. The test is in the history below.'
              : `Your email went to ${form.to.trim()}.`,
          );
        },
        onError: e => {
          const unknown = e instanceof ApiError && e.status === 0 && !dryRun;
          showMessage(
            unknown ? 'Not sure if it was sent' : 'Not sent',
            unknown
              ? 'The connection dropped while sending. Check the history below before you try again.'
              : errorMessage(e),
          );
        },
      },
    );

  const check = () => {
    const found = applicationProblem(form);
    setProblem(found);
    return !found;
  };

  const confirmSend = () => {
    if (!check()) {
      return;
    }
    askToConfirm(
      'Send this application?',
      `To: ${form.to.trim()}\nResume: ${
        resume?.name ?? 'none'
      }\n\nThis sends a real email.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Send', onPress: () => submit(false) },
      ],
    );
  };

  const confirmManual = () =>
    askToConfirm(
      'Mark as applied?',
      `${
        applied ? 'An application is already recorded. ' : ''
      }The whole team will see that you applied by hand.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'I applied',
          onPress: () =>
            markApplied.mutate(undefined, {
              onSuccess: () => setUnsaved(false),
              onError: e => showMessage('Could not save', errorMessage(e)),
            }),
        },
      ],
    );

  return (
    <KeyboardScreen>
      <ScrollView
        testID="apply-scroll"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <AppText variant="heading">{opp.title}</AppText>

        {applied ? (
          <View style={styles.done}>
            <CheckCircle2 size={18} color={tones.green.text} />
            <AppText style={styles.doneText}>
              Already applied on {formatDate(applied.created_at)}
              {applied.to_email ? ` to ${applied.to_email}` : ' by hand'}
            </AppText>
          </View>
        ) : null}

        <Section title="Apply by email">
          {status.data ? (
            <AppText
              variant="muted"
              style={
                limitReached || !status.data.smtp_configured
                  ? styles.warning
                  : undefined
              }
            >
              {status.data.smtp_configured
                ? `The team has sent ${status.data.sent_last_24h} of ${status.data.daily_cap} emails in the last 24 hours.`
                : 'Email is not set up on the server, so you can only save a test.'}
            </AppText>
          ) : null}
          <Field
            label="To"
            testID="apply-to"
            value={form.to}
            onChangeText={to => set({ to })}
            placeholder="hiring@company.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {emails.length > 1 ? (
            <View style={styles.wrap}>
              {emails.map(email => (
                <Chip
                  key={email}
                  label={email}
                  selected={form.to.trim() === email}
                  onPress={() => set({ to: email })}
                />
              ))}
            </View>
          ) : null}
          <Field
            label="Subject"
            testID="apply-subject"
            value={form.subject}
            onChangeText={subject => set({ subject })}
            maxLength={300}
          />
          <Field
            label={
              proposal ? `Message (proposal ${proposal.version})` : 'Message'
            }
            testID="apply-body"
            value={form.body}
            onChangeText={body => set({ body })}
            placeholder="Write here, or make a draft in Proposals first"
            multiline
            scrollEnabled={false}
            maxLength={20000}
            style={styles.body}
          />

          <AppText variant="label">Resume</AppText>
          {resumes.data?.length ? (
            <View style={styles.wrap}>
              {resumes.data.map(r => (
                <Chip
                  key={r.id}
                  label={r.is_default ? `${r.name} (default)` : r.name}
                  selected={r.id === resume?.id}
                  onPress={() => setResumeId(r.id)}
                />
              ))}
            </View>
          ) : resumes.data ? (
            <View style={styles.noResume}>
              <AppText variant="muted">
                No resume yet, so nothing will be attached.
              </AppText>
              <Button
                secondary
                label="Add a resume"
                onPress={() => navigation.navigate('Resumes')}
              />
            </View>
          ) : resumes.isError ? (
            <Button
              secondary
              label="Could not load resumes. Try again"
              onPress={() => resumes.refetch()}
            />
          ) : (
            <AppText variant="muted">Loading resumes</AppText>
          )}

          {problem ? (
            <AppText accessibilityRole="alert" style={styles.problem}>
              {problem}
            </AppText>
          ) : null}
          <Button
            testID="apply-send"
            label="Review and send"
            icon={<Send size={18} color="#FFFFFF" />}
            loading={apply.isPending}
            // Without the resume list the server would attach one unseen.
            disabled={
              busy ||
              !resumes.data ||
              !status.data?.smtp_configured ||
              limitReached
            }
            onPress={confirmSend}
          />
          <Button
            secondary
            testID="apply-test"
            label="Save as a test (sends nothing)"
            disabled={busy || !resumes.data}
            onPress={() => check() && submit(true)}
          />
        </Section>

        <Section title="Apply by hand">
          <AppText variant="muted">
            For Upwork, LinkedIn and company forms: copy the message, apply on
            the posting, then mark it here.
          </AppText>
          <View style={styles.row}>
            <Button
              secondary
              style={styles.half}
              label={copied ? 'Copied' : 'Copy'}
              icon={<Copy size={18} color={colors.text} />}
              disabled={!form.body}
              onPress={() => {
                Clipboard.setString(form.body);
                setCopied(true);
              }}
            />
            {isWebUrl(opp.url) ? (
              <Button
                secondary
                style={styles.half}
                label="Posting"
                icon={<ExternalLink size={18} color={colors.text} />}
                onPress={() => openUrl(opp.url!)}
              />
            ) : null}
          </View>
          <Button
            secondary
            testID="apply-manual"
            label="I applied by hand"
            loading={markApplied.isPending}
            disabled={busy}
            onPress={confirmManual}
          />
        </Section>

        {history.data?.length ? (
          <Section title="History">
            {history.data.map(application => (
              <Card key={application.id}>
                <ApplicationRow application={application} />
              </Card>
            ))}
          </Section>
        ) : null}
      </ScrollView>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 16 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  body: { minHeight: 180, lineHeight: 22, textAlignVertical: 'top' },
  noResume: { gap: 10 },
  warning: { color: colors.amber },
  problem: { color: colors.red },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    borderRadius: 12,
    borderColor: tones.green.border,
    backgroundColor: tones.green.background,
  },
  doneText: { flex: 1, color: tones.green.text },
});
