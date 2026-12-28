import { beforeEach, expect, test, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  getItemAsync: vi.fn(),
  setItemAsync: vi.fn(),
  randomUUID: vi.fn(),
  deviceName: "Test Phone" as string | null,
  modelName: "Test Model" as string | null,
}))

vi.mock("expo-secure-store", () => ({
  getItemAsync: mocks.getItemAsync,
  setItemAsync: mocks.setItemAsync,
}))

vi.mock("expo-device", () => ({
  get deviceName() {
    return mocks.deviceName
  },
  get modelName() {
    return mocks.modelName
  },
}))

vi.mock("@/uuid", () => ({
  randomUUID: mocks.randomUUID,
}))

vi.mock("react-native", () => ({
  Platform: { OS: "ios" },
}))

beforeEach(() => {
  vi.resetModules()
  mocks.getItemAsync.mockReset()
  mocks.setItemAsync.mockReset()
  mocks.randomUUID.mockReset()
  mocks.randomUUID.mockReturnValue("44444444-4444-4444-8444-444444444444")
  mocks.deviceName = "Test Phone"
  mocks.modelName = "Test Model"
})

test("uses the persisted install UUID and device name", async () => {
  mocks.getItemAsync.mockResolvedValue("55555555-5555-4555-8555-555555555555")
  const { getProgressDevice } = await import("./progressDevice")

  await expect(getProgressDevice()).resolves.toEqual({
    id: "urn:uuid:55555555-5555-4555-8555-555555555555",
    name: "Test Phone",
  })
  expect(mocks.randomUUID).not.toHaveBeenCalled()
  expect(mocks.setItemAsync).not.toHaveBeenCalled()
})

test("shares one persisted identity across concurrent callers", async () => {
  mocks.getItemAsync.mockResolvedValue(null)
  mocks.setItemAsync.mockResolvedValue(undefined)
  const { getProgressDevice } = await import("./progressDevice")

  const [first, second] = await Promise.all([
    getProgressDevice(),
    getProgressDevice(),
  ])

  expect(first).toEqual(second)
  expect(first.id).toBe("urn:uuid:44444444-4444-4444-8444-444444444444")
  expect(mocks.randomUUID).toHaveBeenCalledTimes(1)
  expect(mocks.setItemAsync).toHaveBeenCalledTimes(1)
})

test("retries persistence without replacing an unsaved UUID", async () => {
  mocks.getItemAsync.mockResolvedValue(null)
  mocks.setItemAsync
    .mockRejectedValueOnce(new Error("storage unavailable"))
    .mockResolvedValueOnce(undefined)
  const { getProgressDevice } = await import("./progressDevice")

  await expect(getProgressDevice()).rejects.toThrow("storage unavailable")
  await expect(getProgressDevice()).resolves.toEqual({
    id: "urn:uuid:44444444-4444-4444-8444-444444444444",
    name: "Test Phone",
  })
  expect(mocks.randomUUID).toHaveBeenCalledTimes(1)
  expect(mocks.setItemAsync).toHaveBeenCalledTimes(2)
})

test("keeps one identity after concurrent callers fail", async () => {
  mocks.getItemAsync.mockResolvedValue(null)
  mocks.setItemAsync.mockRejectedValue(new Error("storage unavailable"))
  const { getProgressDevice } = await import("./progressDevice")

  const results = await Promise.allSettled([
    getProgressDevice(),
    getProgressDevice(),
  ])
  expect(results.every((result) => result.status === "rejected")).toBe(true)

  mocks.setItemAsync.mockResolvedValue(undefined)
  await expect(getProgressDevice()).resolves.toMatchObject({
    id: "urn:uuid:44444444-4444-4444-8444-444444444444",
  })
  expect(mocks.randomUUID).toHaveBeenCalledTimes(1)
  expect(mocks.setItemAsync).toHaveBeenCalledTimes(2)
})

test("falls back to a model name for the display name", async () => {
  mocks.deviceName = null
  mocks.getItemAsync.mockResolvedValue("55555555-5555-4555-8555-555555555555")
  const { getProgressDevice } = await import("./progressDevice")

  await expect(getProgressDevice()).resolves.toMatchObject({
    name: "Test Model",
  })
})
