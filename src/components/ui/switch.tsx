"use client"

import * as React from "react"
import * as SwitchPrimitives from "@radix-ui/react-switch"
import { cn } from "@/lib/utils"

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    className={cn(
      // Stil v3: the track is the one pill left in the app besides dots and
      // avatars; off is the ink wash, on is the ink. On a touch screen the
      // 36x20 track takes a 40 x 40 tap that takes no room: an ::after 12 px
      // above and below and 4 px at the sides, counted from inside the 2 px
      // border (10 px gave 36, measured with elementFromPoint at 390). bokföring.ai: under the pointer
      // the track moves a step: on eases to 80 % ink, as the primary
      // button's fill does, off deepens from 20 to 28 %.
      "peer relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent pointer-coarse:after:absolute pointer-coarse:after:-inset-x-1 pointer-coarse:after:-inset-y-3 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-40 data-[state=checked]:bg-primary/88 data-[state=unchecked]:bg-foreground/20 enabled:hover:data-[state=checked]:bg-primary/80 enabled:hover:data-[state=unchecked]:bg-foreground/28",
      className
    )}
    {...props}
    ref={ref}
  >
    <SwitchPrimitives.Thumb
      className={cn(
        "pointer-events-none block h-4 w-4 rounded-full bg-white shadow-raised ring-0 transition-transform duration-150 ease-emphasized data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0"
      )}
    />
  </SwitchPrimitives.Root>
))
Switch.displayName = SwitchPrimitives.Root.displayName

export { Switch }
