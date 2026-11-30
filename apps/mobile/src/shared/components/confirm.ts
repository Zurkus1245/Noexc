import { Alert } from 'react-native';
import { t, type MessageKey } from '../i18n';

interface ConfirmOptions {
  readonly title: MessageKey;
  readonly body: string;
  readonly confirm: MessageKey;
  readonly cancel?: MessageKey;
  readonly destructive?: boolean;
}

// A two-button system dialog; resolves true only when the user picks the confirming action.
export const confirm = ({ title, body, confirm: confirmKey, cancel = 'common.cancel', destructive = false }: ConfirmOptions) =>
  new Promise<boolean>((resolve) => {
    Alert.alert(t(title), body, [
      { text: t(cancel), style: 'cancel', onPress: () => resolve(false) },
      { text: t(confirmKey), style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });

// BR-NUT-002: below the specialist-approved threshold the save needs an explicit second step; never a block.
export const confirmLowKcal = (threshold: number) =>
  confirm({ title: 'nutrition.lowTitle', body: t('nutrition.lowBody', { threshold: String(threshold) }), confirm: 'nutrition.lowSave', cancel: 'nutrition.lowEdit' });
