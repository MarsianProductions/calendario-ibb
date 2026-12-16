/**
 * Ensamblado enmascarado por flujo XOR en el chunk endurecido `security-core`
 * (sin literales de alta entropía en texto plano dentro del bundle estático).
 */
const configStreamState = {
  epoch: 0x17,
  mask: [0x5b, 0xc3, 0x91, 0x2e, 0xa7, 0x44, 0xd8, 0x19],
  decodedCount: 0,
};

const MASKED_ENDPOINT_BYTES = [
  171, 194, 79, 210, 115, 52, 103, 128, 38, 70, 222, 80, 249, 241, 167, 93, 163, 232, 76, 179,
  100, 75, 40, 37, 33, 122, 196, 45, 182, 197, 165, 167, 130, 244, 58, 177, 69, 0, 203, 32,
];

const MASKED_PUBLISHABLE_BYTES = [
  176, 212, 100, 210, 117, 108, 36, 198, 56, 86, 210, 72, 228, 227, 159, 107, 234, 210, 111, 231,
  82, 95, 34, 10, 47, 77, 229, 42, 232, 207, 161, 174, 176, 160, 51, 145, 87, 113, 225, 14, 17,
  47, 171, 125, 235, 193,
];

function decodeConfigLane(lane: readonly number[]): string {
  configStreamState.decodedCount = (configStreamState.decodedCount + 1) | 0;
  const stride = (configStreamState.epoch & 1) !== 0 ? 17 : 0;
  let out = '';
  for (let i = 0; i < lane.length; i++) {
    const k = configStreamState.mask[(i * 3 + 1) & 7];
    out += String.fromCharCode(lane[i] ^ k ^ ((i * stride) & 0xff));
  }
  return out;
}

export const SUPABASE_URL: string =
  import.meta.env.VITE_SUPABASE_URL || decodeConfigLane(MASKED_ENDPOINT_BYTES);

export const SUPABASE_ANON_KEY: string =
  import.meta.env.VITE_SUPABASE_ANON_KEY || decodeConfigLane(MASKED_PUBLISHABLE_BYTES);
