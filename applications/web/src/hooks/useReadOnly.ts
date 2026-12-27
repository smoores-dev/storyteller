import { useGetCurrentUserQuery } from "@/store/api"

export function useReadOnly() {
  const { readOnly } = useGetCurrentUserQuery(undefined, {
    selectFromResult: (result) => ({
      readOnly: !!result.data?.readOnly,
    }),
  })
  return readOnly
}
