import type { ReactNode } from 'react';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, Chip, ErrorBanner, Pill, Screen, ScreenHeader, Text, spacing } from '@noexcuse/ui';
import { ApiErrorBanner } from '../../../shared/components/ApiErrorBanner';
import { t } from '../../../shared/i18n';
import { ConsentSettings } from '../../consent/components/ConsentSettings';
import { SurveySummary } from '../../survey/components/SurveySummary';
import { DeleteAccountSheet } from '../components/DeleteAccountSheet';
import { DisplayNameSheet } from '../components/DisplayNameSheet';
import { useExportData, useShareExport, useSignOut } from '../hooks/useAccountActions';
import { useMe } from '../hooks/useMe';

const EXPORT_INDENT = 2;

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
  const exportData = useExportData();
  const shareExport = useShareExport();
  const signOut = useSignOut();
  const [editingName, setEditingName] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const exportedJson = exportData.data === undefined ? null : JSON.stringify(exportData.data, null, EXPORT_INDENT);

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

      <Card>
        <Text variant="label">{t('account.dataSection')}</Text>
        <Text variant="caption" tone="muted">
          {t('account.exportHint')}
        </Text>
        <Button
          label={t('account.exportData')}
          variant="secondary"
          loading={exportData.isPending}
          onPress={() => exportData.mutate()}
        />
        {exportData.isError ? <ApiErrorBanner error={exportData.error} onRetry={() => exportData.mutate()} /> : null}
        {exportedJson === null ? null : (
          <>
            <Text variant="caption" selectable>
              {exportedJson}
            </Text>
            <Button label={t('common.share')} variant="secondary" onPress={() => shareExport.mutate(exportedJson)} />
            {shareExport.isError ? <ErrorBanner message={t('account.shareFailed')} /> : null}
          </>
        )}
      </Card>

      <Card>
        <Text variant="label">{t('account.accountSection')}</Text>
        <Button
          label={t('common.signOut')}
          variant="secondary"
          loading={signOut.isPending}
          onPress={() => signOut.mutate()}
        />
        <Button label={t('account.deleteAccount')} variant="danger" onPress={() => setDeleting(true)} />
      </Card>

      <DisplayNameSheet
        visible={editingName}
        currentName={me?.displayName ?? ''}
        onClose={() => setEditingName(false)}
      />
      <DeleteAccountSheet visible={deleting} onClose={() => setDeleting(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xs, alignItems: 'flex-start' },
});
