import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Bot, FileText, Kanban, Send, Sparkles } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { errorMessage } from '../api/client';
import type { Opportunity } from '../api/opportunities';
import { METHOD_LABEL, VERDICT_META } from '../applying/format';
import { useAnalyze, useClassify, useConvertToLead } from '../applying/hooks';
import { AppText, Badge, Button, Card } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';
import { showMessage } from '../components/ConfirmDialog';

const LISTS = [
  ['deliverables', 'To deliver'],
  ['tech_stack', 'Technology'],
  ['timeline', 'Timeline'],
  ['red_flags', 'Watch out'],
  ['questions_to_ask', 'Ask the client'],
] as const;

function Requirements({ opp }: { opp: Opportunity }) {
  const analyze = useAnalyze(opp.id);
  // Can hold only the "worth applying" answer, which has no summary.
  const found = opp.analysis?.summary ? opp.analysis : null;
  return (
    <Card style={styles.card}>
      <AppText variant="heading">What do they need?</AppText>
      {found ? (
        <>
          <AppText selectable>{found.summary}</AppText>
          {LISTS.map(([key, label]) =>
            found[key]?.length ? (
              <View key={key}>
                <AppText variant="label">{label}</AppText>
                {found[key].map((item, index) => (
                  <AppText key={index}>• {item}</AppText>
                ))}
              </View>
            ) : null,
          )}
          {found.ai_used === false ? (
            <AppText variant="muted" style={styles.basic}>
              Basic answer: the AI was not available.
            </AppText>
          ) : null}
        </>
      ) : (
        <AppText variant="muted">
          The AI lists the work, the technology, the risks and what to ask.
        </AppText>
      )}
      <Button
        secondary
        testID="opp-analyze"
        label={found ? 'Read it again' : 'Read with AI'}
        icon={<Sparkles size={18} color={colors.primaryText} />}
        loading={analyze.isPending}
        onPress={() =>
          analyze.mutate(undefined, {
            onError: e =>
              showMessage('Could not read this one', errorMessage(e)),
          })
        }
      />
    </Card>
  );
}

/** What the team can do with an opportunity: check, write, apply, add to CRM. */
export function ActionsPanel({ opp }: { opp: Opportunity }) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const classify = useClassify(opp.id);
  const convert = useConvertToLead(opp.id);
  const verdict = opp.analysis?.classification;
  const meta = verdict && VERDICT_META[verdict.recommend];

  const addToCrm = () => {
    // The server saves the place as the lead's city, and a lead without one
    // makes the whole CRM list fail for the team.
    if (!opp.country && !opp.location) {
      showMessage(
        'Cannot add this one yet',
        'This posting has no country or location, and the CRM cannot show a lead without one. You can add it by hand from the CRM tab.',
      );
      return;
    }
    convert.mutate(undefined, {
      onError: e => showMessage('Could not add to CRM', errorMessage(e)),
    });
  };

  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <Button
          secondary
          testID="opp-proposals"
          style={styles.half}
          label="Proposals"
          icon={<FileText size={18} color={colors.text} />}
          onPress={() => navigation.navigate('Proposals', { id: opp.id })}
        />
        <Button
          secondary
          testID="opp-apply"
          style={styles.half}
          label="Apply"
          icon={<Send size={18} color={colors.text} />}
          onPress={() => navigation.navigate('Apply', { id: opp.id })}
        />
      </View>
      {opp.crm_lead_id ? (
        <Button
          secondary
          testID="opp-open-crm"
          label="Open in CRM"
          icon={<Kanban size={18} color={colors.green} />}
          onPress={() =>
            navigation.navigate(
              'LeadDetail',
              { id: opp.crm_lead_id! },
              { pop: true },
            )
          }
        />
      ) : (
        <Button
          secondary
          testID="opp-add-crm"
          label="Add to CRM"
          icon={<Kanban size={18} color={colors.text} />}
          loading={convert.isPending}
          onPress={addToCrm}
        />
      )}

      <Button
        secondary
        testID="opp-copilot"
        label="Ask Copilot"
        icon={<Bot size={18} color={colors.text} />}
        onPress={() =>
          navigation.navigate('OpportunityCopilot', {
            id: opp.id,
            title: opp.title,
          })
        }
      />

      <Card style={styles.card}>
        <AppText variant="heading">Is it worth applying?</AppText>
        {verdict ? (
          <>
            <View style={styles.verdict}>
              <Badge
                label={meta?.label ?? verdict.recommend}
                tone={meta?.tone ?? 'neutral'}
              />
              <AppText variant="muted">Fit {verdict.fit}/100</AppText>
            </View>
            {verdict.reason ? <AppText>{verdict.reason}</AppText> : null}
            <AppText variant="muted">
              {METHOD_LABEL[verdict.apply_method] ?? 'Check the posting'}
            </AppText>
            {verdict.ai_used ? null : (
              <AppText variant="muted" style={styles.basic}>
                Basic answer: the AI was not available.
              </AppText>
            )}
          </>
        ) : (
          <AppText variant="muted">
            The AI reads the posting and suggests apply, maybe or skip.
          </AppText>
        )}
        <Button
          secondary
          testID="opp-classify"
          label={verdict ? 'Check again' : 'Check with AI'}
          icon={<Sparkles size={18} color={colors.primaryText} />}
          loading={classify.isPending}
          onPress={() =>
            classify.mutate(undefined, {
              onError: e =>
                showMessage('Could not check this one', errorMessage(e)),
            })
          }
        />
      </Card>
      <Requirements opp={opp} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  card: { gap: 10, marginTop: 4 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  basic: { color: colors.amber },
});
