import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors, icon } from '../tokens';
import { ICONS, type IconName, type IconShape } from './icons';

export interface IconProps {
  readonly name: IconName;
  readonly size?: number;
  readonly color?: ColorValue;
}

const VIEW_BOX = '0 0 24 24';

// Decorative: an SVG is not an accessibility element; the control that holds the icon carries the label.
export function Icon({ name, size = icon.size, color = colors.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox={VIEW_BOX}>
      {ICONS[name].map((shape, index) => (
        <Shape key={index} shape={shape} color={color} />
      ))}
    </Svg>
  );
}

function Shape({ shape, color }: { readonly shape: IconShape; readonly color: ColorValue }) {
  const stroke = { stroke: color, strokeWidth: icon.stroke, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  const fill = { fill: color, stroke: 'none' } as const;
  switch (shape.kind) {
    case 'path':
      return <Path d={shape.d} {...(shape.filled ? fill : stroke)} />;
    case 'circle':
      return <Circle cx={shape.cx} cy={shape.cy} r={shape.r} {...(shape.filled ? fill : stroke)} />;
    case 'rect':
      return <Rect x={shape.x} y={shape.y} width={shape.width} height={shape.height} rx={shape.rx} {...stroke} />;
  }
}
