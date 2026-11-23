// Mock data is an explicit development/demo opt-in, never a network fallback.
export const isMockMode = process.env.NEXT_PUBLIC_MOCK_MODE === 'true'
