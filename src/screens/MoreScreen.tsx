import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Building2,
  ChartColumn,
  ChevronRight,
  FileUser,
  Landmark,
  LogOut,
  Mail,
  MapPin,
  Radar,
  SearchCheck,
  SendHorizontal,
  Settings,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { AppText, Button, Card, ScreenHeader } from '../components/ui';
import { BottomBar } from '../components/BottomBar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { RootStackParamList } from '../navigation/types';
import { humanizeKey } from '../opportunities/format';
import { colors, fonts } from '../theme';

const PAGES = [
  {
    route: 'LeadEngine',
    title: 'Lead Engine',
    detail: 'Research a company and its contact',
    Icon: Building2,
  },
  {
    route: 'LeadFinder',
    title: 'Lead Finder',
    detail: 'Local businesses from Google Maps',
    Icon: MapPin,
  },
  {
    route: 'Analyzer',
    title: 'Website Analyzer',
    detail: 'Problems of a company, from eight sources',
    Icon: SearchCheck,
  },
  {
    route: 'Drafts',
    title: 'Emails',
    detail: 'Drafts to check and send',
    Icon: Mail,
  },
  {
    route: 'Tenders',
    title: 'Tenders (RFP)',
    detail: 'Government tenders with bid advice',
    Icon: Landmark,
  },
  {
    route: 'Applications',
    title: 'Applications',
    detail: 'Everything the team applied to',
    Icon: SendHorizontal,
  },
  {
    route: 'Resumes',
    title: 'Resumes',
    detail: 'Files you attach to applications',
    Icon: FileUser,
  },
  {
    route: 'Analytics',
    title: 'Analytics',
    detail: 'What the opportunity search found',
    Icon: ChartColumn,
  },
  {
    route: 'Sources',
    title: 'Sources',
    detail: 'Where opportunities come from',
    Icon: Radar,
  },
  {
    route: 'Settings',
    title: 'Settings',
    detail: 'Reminders and version',
    Icon: Settings,
  },
] as const;

export function MoreScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, signOut } = useAuth();
  const [asking, setAsking] = useState(false);
  const name = user?.full_name || user?.email || '';

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title="More" />
        <Card style={styles.profile}>
          <View style={styles.avatar}>
            <AppText style={styles.initial}>
              {name.charAt(0).toUpperCase()}
            </AppText>
          </View>
          <View style={styles.details}>
            <AppText variant="heading">{name}</AppText>
            <AppText variant="muted">{user?.email}</AppText>
            <AppText variant="muted">
              {[
                humanizeKey(user?.role.toLowerCase() ?? ''),
                user?.organization?.name,
              ]
                .filter(Boolean)
                .join(' · ')}
            </AppText>
          </View>
        </Card>
        <View style={styles.pages}>
          {PAGES.map(({ route, title, detail, Icon }) => (
            <Pressable
              key={route}
              testID={`more-${route}`}
              accessibilityRole="button"
              onPress={() => navigation.navigate(route)}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Card style={styles.page}>
                <Icon size={20} color={colors.primaryText} />
                <View style={styles.details}>
                  <AppText variant="heading">{title}</AppText>
                  <AppText variant="muted">{detail}</AppText>
                </View>
                <ChevronRight size={18} color={colors.textFaint} />
              </Card>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <BottomBar inTabs>
        <Button
          secondary
          testID="logout"
          label="Log out"
          icon={<LogOut size={18} color={colors.text} />}
          onPress={() => setAsking(true)}
        />
      </BottomBar>
      <ConfirmDialog
        visible={asking}
        title="Log out?"
        message="You will need your password to log in again."
        confirmLabel="Log out"
        Icon={LogOut}
        onCancel={() => setAsking(false)}
        onConfirm={signOut}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingTop: 8, gap: 12 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  initial: { fontFamily: fonts.bold, fontSize: 18 },
  details: { flex: 1 },
  pages: { gap: 10 },
  page: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pressed: { opacity: 0.6 },
});
