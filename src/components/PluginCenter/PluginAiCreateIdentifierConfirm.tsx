import { Button, message } from 'antd';
import { CheckOutlined } from '@ant-design/icons';
import type { AiPluginBlueprint } from '../../utils/aiPluginGenerator';
import { validatePluginIdentifier, validatePluginName } from '../../utils/pluginUtils';

export interface PluginAiCreateConfirmValues {
  name: string;
  identifier: string;
}

interface PluginAiCreateIdentifierConfirmProps {
  blueprint: AiPluginBlueprint;
  versionLabel: string;
  existingIdentifiers: string[];
  disabled?: boolean;
  confirmLabel?: string;
  onConfirm: (values: PluginAiCreateConfirmValues) => void;
}

export function PluginAiCreateIdentifierConfirm({
  blueprint,
  versionLabel,
  existingIdentifiers,
  disabled,
  confirmLabel = '确认并应用配置',
  onConfirm,
}: PluginAiCreateIdentifierConfirmProps) {
  const name = blueprint.name.trim();
  const identifier = blueprint.identifier.trim();
  const refCode = `${identifier || 'identifier'}@${versionLabel}`;

  const handleConfirm = () => {
    const nameValidation = validatePluginName(name);
    const idValidation = validatePluginIdentifier(identifier);

    if (nameValidation) {
      message.warning(nameValidation);
      return;
    }
    if (idValidation) {
      message.warning(idValidation);
      return;
    }
    if (existingIdentifiers.includes(identifier)) {
      message.warning('插件标识已存在，请在下方输入框修改标识后重试');
      return;
    }

    onConfirm({ name, identifier });
  };

  return (
    <div className="plugin-ai-id-confirm">
      <dl className="plugin-ai-id-confirm__list">
        <div className="plugin-ai-id-confirm__row">
          <dt>插件名称</dt>
          <dd>{name}</dd>
        </div>
        <div className="plugin-ai-id-confirm__row">
          <dt>插件标识</dt>
          <dd>
            <code>{identifier}</code>
          </dd>
        </div>
        <div className="plugin-ai-id-confirm__row">
          <dt>流水线使用方式</dt>
          <dd>
            <code>{refCode}</code>
          </dd>
        </div>
      </dl>

      <p className="plugin-ai-id-confirm__hint">
        如需修改标识，请在下方输入框输入，例如：标识改为 maven_custom_build。确认后标识不可再改。
      </p>

      <div className="plugin-ai-id-confirm__actions">
        <Button
          type="primary"
          icon={<CheckOutlined />}
          onClick={handleConfirm}
          disabled={disabled || !name || !identifier}
          className="plugin-ai-id-confirm__submit"
        >
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
