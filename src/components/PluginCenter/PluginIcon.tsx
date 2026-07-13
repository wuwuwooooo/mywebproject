interface PluginIconProps {
  color: string;
  text: string;
  size?: 'small' | 'medium' | 'large';
}

const SIZE_MAP = {
  small: 32,
  medium: 40,
  large: 48,
};

export function PluginIcon({ color, text, size = 'medium' }: PluginIconProps) {
  const px = SIZE_MAP[size];
  const fontSize = size === 'small' ? 11 : size === 'large' ? 14 : 12;

  return (
    <div
      className="plugin-center__icon"
      style={{
        width: px,
        height: px,
        backgroundColor: color,
        fontSize,
      }}
    >
      {text}
    </div>
  );
}
