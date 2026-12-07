# @storyteller/intl

Storyteller's translations, and the `use-intl` helpers its web packages share.

## React

```tsx
import { IntlProvider, useTranslation } from "@storyteller/intl"
import en from "@storyteller/intl/messages/en.json"

function Title() {
  const t = useTranslation("AlignmentReport")
  return <h1>{t("title")}</h1>
}

export function App() {
  return (
    <IntlProvider locale="en" messages={en} richTags={{}}>
      <Title />
    </IntlProvider>
  )
}
```

`react` and `use-intl` are peer dependencies.
