import { FileText, Plus, Trash2, Upload } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  deleteResume,
  makeDefaultResume,
  type PickedFile,
  type Resume,
} from '../api/applying';
import { errorMessage } from '../api/client';
import { fileSize } from '../applying/format';
import {
  useResumeAction,
  useResumes,
  useUploadResume,
} from '../applying/hooks';
import {
  MAX_RESUME_BYTES,
  clearResumeFiles,
  openResume,
  pickResume,
} from '../applying/resumeFiles';
import { KeyboardScreen } from '../components/KeyboardScreen';
import { ListEmpty, usePullToRefresh } from '../components/ListState';
import { AppText, Badge, Button, Card, Field } from '../components/ui';
import { BottomBar } from '../components/BottomBar';
import { formatDate } from '../opportunities/format';
import { colors } from '../theme';
import { askToConfirm, showMessage } from '../components/ConfirmDialog';

const failed = (title: string) => (e: unknown) =>
  showMessage(title, errorMessage(e));

export function ResumesScreen() {
  const insets = useSafeAreaInsets();
  const query = useResumes();
  const refreshControl = usePullToRefresh(query.refetch);
  const upload = useUploadResume();
  const makeDefault = useResumeAction(makeDefaultResume);
  const remove = useResumeAction(deleteResume);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [name, setName] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);

  useEffect(
    () => () => {
      clearResumeFiles();
    },
    [],
  );

  const choose = async () => {
    try {
      const picked = await pickResume();
      if (!picked) {
        return;
      }
      const { size, ...rest } = picked;
      if (size !== null && size > MAX_RESUME_BYTES) {
        showMessage('File too large', 'Choose a file of 5 MB or less.');
        return;
      }
      setFile(rest);
      setName(rest.name.replace(/\.[^.]+$/, '').slice(0, 120));
      setIsDefault(false);
    } catch (e) {
      failed('Could not open that file')(e);
    }
  };

  const view = async (resume: Resume) => {
    setOpeningId(resume.id);
    try {
      await openResume(resume);
    } catch (e) {
      failed('Could not open the resume')(e);
    } finally {
      setOpeningId(null);
    }
  };

  const confirmDelete = (resume: Resume) =>
    askToConfirm(
      `Delete "${resume.name}"?`,
      'It is deleted for the whole team and cannot be brought back.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            remove.mutate(resume.id, { onError: failed('Could not delete') }),
        },
      ],
    );

  const busy = makeDefault.isPending || remove.isPending;

  const bottom = file ? insets.bottom + 32 : 16;
  return (
    <KeyboardScreen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottom }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={refreshControl}
      >
        <AppText variant="muted">
          Resumes are shared with the whole team. The default one is attached
          unless you pick another.
        </AppText>

        {file ? (
          <Card style={styles.card}>
            <AppText variant="heading">New resume</AppText>
            <AppText variant="muted">{file.name}</AppText>
            <Field
              label="Name"
              testID="resume-name"
              value={name}
              onChangeText={setName}
              maxLength={120}
            />
            <View style={styles.row}>
              <AppText style={styles.grow}>Use as the default</AppText>
              <Switch
                accessibilityLabel="Use as the default"
                value={isDefault}
                onValueChange={setIsDefault}
                trackColor={{ true: colors.primary }}
              />
            </View>
            <View style={styles.row}>
              <Button
                secondary
                style={styles.grow}
                label="Cancel"
                disabled={upload.isPending}
                onPress={() => setFile(null)}
              />
              <Button
                testID="resume-upload"
                style={styles.grow}
                label="Upload"
                icon={<Upload size={18} color="#FFFFFF" />}
                loading={upload.isPending}
                disabled={!name.trim()}
                onPress={() =>
                  upload.mutate(
                    { name: name.trim(), file, isDefault },
                    {
                      onSuccess: () => setFile(null),
                      onError: failed('Could not upload'),
                    },
                  )
                }
              />
            </View>
          </Card>
        ) : null}

        {query.data?.length ? (
          query.data.map(resume => (
            <Card key={resume.id} style={styles.card}>
              <View style={styles.row}>
                <FileText size={20} color={colors.primaryText} />
                <View style={styles.grow}>
                  <AppText variant="heading">{resume.name}</AppText>
                  <AppText variant="muted" numberOfLines={1}>
                    {resume.filename}
                  </AppText>
                  <AppText variant="muted">
                    {fileSize(resume.size)} · {formatDate(resume.created_at)}
                  </AppText>
                </View>
                {resume.is_default ? (
                  <Badge label="Default" tone="green" />
                ) : null}
              </View>
              <View style={styles.row}>
                <Button
                  secondary
                  style={styles.grow}
                  label="Open"
                  loading={openingId === resume.id}
                  disabled={openingId !== null}
                  onPress={() => view(resume)}
                />
                {resume.is_default ? null : (
                  <Button
                    secondary
                    style={styles.grow}
                    label="Make default"
                    disabled={busy}
                    onPress={() =>
                      makeDefault.mutate(resume.id, {
                        onError: failed('Could not change the default'),
                      })
                    }
                  />
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${resume.name}`}
                  disabled={busy}
                  onPress={() => confirmDelete(resume)}
                  style={({ pressed }) => [
                    styles.delete,
                    (pressed || busy) && styles.pressed,
                  ]}
                >
                  <Trash2 size={18} color={colors.red} />
                </Pressable>
              </View>
            </Card>
          ))
        ) : (
          <ListEmpty
            query={query}
            failed="Could not load resumes"
            title="No resumes yet"
          />
        )}
      </ScrollView>
      {file ? null : (
        <BottomBar>
          <Button
            testID="resume-add"
            label="Add a resume (PDF or Word)"
            icon={<Plus size={18} color="#FFFFFF" />}
            onPress={choose}
          />
        </BottomBar>
      )}
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: 16, paddingTop: 8, gap: 12 },
  card: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  delete: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.5 },
});
