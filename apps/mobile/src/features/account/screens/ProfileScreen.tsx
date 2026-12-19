import type { ReactNode } from 'react';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, Card, Chip, Pill, Screen, ScreenHeader, Text, spacing } from '@noexcuse/ui';
import { t } from '../../../shared/i18n';
import { ConsentSettings } from '../../consent/components/ConsentSettings';
import { SurveySummary } from '../../survey/components/SurveySummary';
import { AccountDataCards } from '../components/AccountDataCards';
import { DisplayNameSheet } from '../components/DisplayNameSheet';
import { useMe } from '../hooks/useMe';

interface ProfileScreenProps {
  readonly role: 'coach' | 'client';
  // Role badge text next to the name (for a client it tells whether a coach is linked).
  readonly badge: string;
  // The role's own sections (invite code for a coach, coach link for a client), between the profile and the settings.
  readonly children?: ReactNode;
}

// The shared profile frame (prototypes c-profile / t-profile): who, the role's sections, consents, data, account.
export function ProfileScreen({ role, badge, children }: ProfileScreenProps) {
  const me = useMe(true).data;
  const [editingName, setEditingName] = useState(false);

  return (
    <Screen scroll>
      <ScreenHeader title={t('tabs.profile')} />

      <Card>
        <View style={styles.person}>
          <Avatar name={me?.displayName ?? ''} />
          <View style={styles.text}>
            <Text variant="label">{me?.displayName}</Text>
            <Pill label={badge} />
            {role === 'client' ? <SurveySummary /> : null}
          </View>
          <Chip label={t('profile.editName')} onPress={() => setEditingName(true)} />
        </View>
      </Card>

      {children}

      <Card>
        <ConsentSettings role={role} />
      </Card>

      <AccountDataCards />

      <DisplayNameSheet
        visible={editingName}
        currentName={me?.displayName ?? ''}
        onClose={() => setEditingName(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xs, alignItems: 'flex-start' },
});
