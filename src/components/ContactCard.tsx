import {
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  User,
  type LucideIcon,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { colors } from '../theme';
import { openUrl, webUrl } from './links';
import { AppText, Card } from './ui';

type Text = string | null | undefined;

/** Name, phone, email and links of a lead; a tap calls, writes or opens. */
export function ContactCard(props: {
  owner_name?: Text;
  phone?: Text;
  email?: Text;
  website?: Text;
  linkedin?: Text;
  place?: Text;
}) {
  const { owner_name, phone, email, website, linkedin, place } = props;
  const all: [LucideIcon, Text, string?][] = [
    [User, owner_name],
    [Phone, phone, phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : undefined],
    [Mail, email, `mailto:${email}`],
    [Globe, website, website ? webUrl(website) : undefined],
    [ExternalLink, linkedin, linkedin ? webUrl(linkedin) : undefined],
    [MapPin, place],
  ];
  const rows = all.filter(([, value]) => value);
  return (
    <Card>
      {rows.map(([Icon, value, url]) => (
        <Pressable
          key={value}
          accessibilityRole={url ? 'link' : undefined}
          disabled={!url}
          onPress={() => openUrl(url!)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Icon size={18} color={url ? colors.cyan : colors.textFaint} />
          <AppText style={[styles.text, !!url && styles.link]}>{value}</AppText>
        </Pressable>
      ))}
      {rows.length ? null : (
        <AppText variant="muted">No contact details yet.</AppText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  text: { flex: 1 },
  link: { color: colors.cyan },
  pressed: { opacity: 0.6 },
});
