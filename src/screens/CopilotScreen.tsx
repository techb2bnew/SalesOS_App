import { useHeaderHeight } from '@react-navigation/elements';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SendHorizontal } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import { askCopilot, type ChatMessage } from '../api/home';
import { AppText, Button, Chip, ScreenHeader } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { colors, fonts } from '../theme';

type Message = ChatMessage & { basic?: boolean };

const FEED_QUESTIONS = [
  'Which opportunities should we apply to first?',
  'Which ones fit a Shopify team?',
];
const JOB_QUESTIONS = [
  'Should we bid on this?',
  'What are the risks?',
  'What should we ask the client?',
];

function Chat({ opportunityId }: { opportunityId: string | null }) {
  const headerHeight = useHeaderHeight();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const draft = useRef('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = async (all: Message[]) => {
    setMessages(all);
    setError(null);
    setWaiting(true);
    try {
      // The server uses the last six messages before the question.
      const history = all
        .slice(-7, -1)
        .map(({ role, content }) => ({ role, content }));
      const answer = await askCopilot(
        all[all.length - 1].content,
        opportunityId,
        history,
      );
      setMessages([
        ...all,
        { role: 'assistant', content: answer.reply, basic: !answer.ai_used },
      ]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setWaiting(false);
    }
  };

  const send = (text: string) => {
    const content = text.trim();
    // After an error, "Try again" repeats the question that is still open.
    if (!content || waiting || error) {
      return;
    }
    draft.current = '';
    input.current?.clear();
    ask([...messages, { role: 'user', content }]);
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      <ScrollView
        ref={scroll}
        style={styles.screen}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd()}
      >
        {messages.length === 0 ? (
          <View style={styles.intro}>
            <AppText variant="muted">
              {opportunityId
                ? 'Ask anything about this opportunity, in English or Hinglish.'
                : 'Ask about the best opportunities right now, in English or Hinglish.'}
            </AppText>
            {(opportunityId ? JOB_QUESTIONS : FEED_QUESTIONS).map(question => (
              <View key={question} style={styles.question}>
                <Chip
                  label={question}
                  selected={false}
                  onPress={() => send(question)}
                />
              </View>
            ))}
          </View>
        ) : null}
        {messages.map((message, index) => (
          <View
            key={index}
            style={[styles.bubble, message.role === 'user' && styles.mine]}
          >
            <AppText selectable>{message.content}</AppText>
            {message.basic ? (
              <AppText variant="muted" style={styles.basic}>
                Basic answer: the AI was not available.
              </AppText>
            ) : null}
          </View>
        ))}
        {waiting ? (
          <View style={styles.bubble}>
            <ActivityIndicator color={colors.primaryText} />
          </View>
        ) : null}
        {error ? (
          <View style={styles.error}>
            <AppText accessibilityRole="alert" style={styles.errorText}>
              {error}
            </AppText>
            <Button secondary label="Try again" onPress={() => ask(messages)} />
          </View>
        ) : null}
      </ScrollView>
      <View style={styles.bar}>
        <TextInput
          // Not controlled, so fast typing is never overwritten.
          ref={input}
          testID="copilot-input"
          accessibilityLabel="Message to Copilot"
          style={styles.input}
          onChangeText={text => {
            draft.current = text;
          }}
          placeholder="Ask Copilot"
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.primaryText}
          keyboardAppearance="dark"
          multiline
          maxLength={2000}
        />
        <Pressable
          testID="copilot-send"
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: waiting || !!error }}
          disabled={waiting || !!error}
          onPress={() => send(draft.current)}
          style={[styles.send, (waiting || !!error) && styles.disabled]}
        >
          <SendHorizontal size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

export function CopilotScreen() {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <ScreenHeader title="Copilot" />
      </View>
      <Chat opportunityId={null} />
    </SafeAreaView>
  );
}

type Props = NativeStackScreenProps<RootStackParamList, 'OpportunityCopilot'>;

export function OpportunityCopilotScreen({ route }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom }]}>
      <AppText variant="muted" numberOfLines={1} style={styles.title}>
        {route.params.title}
      </AppText>
      <Chat opportunityId={route.params.id} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 16, paddingTop: 8 },
  title: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  messages: { padding: 16, gap: 10 },
  intro: { gap: 10 },
  question: { alignSelf: 'flex-start' },
  bubble: {
    alignSelf: 'flex-start',
    maxWidth: '88%',
    gap: 8,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.raised,
  },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary },
  basic: { color: colors.amber },
  error: { gap: 10 },
  errorText: { color: colors.red },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 130,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: colors.card,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  send: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  disabled: { opacity: 0.5 },
});
