import { Button } from "@/components/ui/button"

import { useActions, usePanel } from "./panel-context"

/** Who is signed in, with the control to sign out. Renders nothing while signed out. */
export const AccountBar = () => {
  const account = usePanel((state) => state.account)
  const { signOut } = useActions()
  if (account.state !== "signed-in") {
    return null
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground min-w-0 flex-1 truncate" data-osz-part="account">
        {account.label}
      </span>
      <Button data-osz-action="sign-out" onClick={signOut} size="lg" variant="outline">
        Sign out
      </Button>
    </div>
  )
}
