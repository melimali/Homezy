import Svg, { Path } from 'react-native-svg';

const paths = {
  seed: 'M12 21v-8m0 3c-5 0-8-3-8-8 5 0 8 3 8 8Zm0-3c0-5 3-8 8-8 0 5-3 8-8 8ZM8 21h8',
  fertilizer: 'M9 3h6l-1 4 4 4a5 5 0 0 1 2 4v3a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-3a5 5 0 0 1 2-4l4-4-1-4Zm1 4h4m-5 9h6m-3-3v6',
  decor: 'M12 3c.7 4.6 2.4 6.3 7 7-4.6.7-6.3 2.4-7 7-.7-4.6-2.4-6.3-7-7 4.6-.7 6.3-2.4 7-7Zm6 13v5m-2.5-2.5h5',
  album: 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14M6 9h3m-3 4h3m6-4h3m-3 4h3',
  water: 'M12 3c2.3 4 6 7.4 6 12a6 6 0 0 1-12 0c0-4.6 3.7-8 6-12Zm-3 12a3 3 0 0 0 3 3',
  note: 'M9 17V6l11-2v11M9 17c0 1.5-1.3 2.5-3 2.5s-3-1-3-2.5 1.3-2.5 3-2.5 3 1 3 2.5Zm11-2c0 1.5-1.3 2.5-3 2.5s-3-1-3-2.5 1.3-2.5 3-2.5 3 1 3 2.5Z',
  star: 'm12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z',
  plus: 'M12 5v14M5 12h14',
  check: 'm5 12 4 4 10-10',
  lock: 'M8 10V7a4 4 0 0 1 8 0v3m-9 0h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Zm5 4v2',
  close: 'm6 6 12 12M18 6 6 18',
  beds: 'm3 9 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5',
} as const;

export type GardenIconName = keyof typeof paths;

export function GardenIcon({ name, color, size = 20 }: { name: GardenIconName; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path d={paths[name]} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function GreenhouseArt() {
  return (
    <Svg width={82} height={61} viewBox="0 0 100 74" accessible={false}>
      <Path d="M11 59 57 71 92 53 45 43Z" fill="#26382F" opacity={0.36} />
      <Path d="M12 31 55 42 55 68 12 57Z" fill="#94B7A5" stroke="#405D50" strokeWidth={2.7} />
      <Path d="M55 42 89 25 89 51 55 68Z" fill="#799C91" stroke="#405D50" strokeWidth={2.7} />
      <Path d="M12 31 31 12 73 22 55 42Z" fill="#DCE6C3" stroke="#405D50" strokeWidth={2.7} />
      <Path d="M73 22 89 25 55 42Z" fill="#BFDBC4" stroke="#405D50" strokeWidth={2.7} />
      <Path d="M34 37v26m38-29v26M23 20l42 12M13 43l42 11 33-16" fill="none" stroke="#E8EDD5" strokeWidth={1.7} opacity={0.86} />
      <Path d="m36 63 0-15 10 3v15M41 55v3" fill="none" stroke="#36584C" strokeWidth={1.4} />
    </Svg>
  );
}
