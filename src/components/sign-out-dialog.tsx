import * as React from "react";
import { LogOut, Loader2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export interface SignOutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void> | void;
  isSigningOut?: boolean;
  title?: string;
  description?: string;
  className?: string;
}

export function SignOutDialog({
  open,
  onOpenChange,
  onConfirm,
  isSigningOut = false,
  title = "Sign out of your account?",
  description = "You will be signed out of LodgeMate on this device. You will need to sign back in with your credentials to manage your dashboard, inspection requests, or messages.",
  className,
}: SignOutDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={(val) => !isSigningOut && onOpenChange(val)}>
      <AlertDialogContent
        className={cn(
          "w-[calc(100%-2rem)] max-w-sm sm:max-w-md mx-auto",
          "rounded-2xl sm:rounded-3xl border border-border bg-card p-5 sm:p-7 shadow-2xl",
          "pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-7",
          "duration-200 ease-out",
          className,
        )}
      >
        <AlertDialogHeader className="space-y-3 text-center sm:text-left">
          <div className="mx-auto sm:mx-0 flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-8 ring-destructive/5 mb-1 transition-transform">
            <LogOut className="h-6 w-6 stroke-[2.25]" />
          </div>

          <div>
            <AlertDialogTitle className="font-display text-lg sm:text-xl font-bold tracking-tight text-foreground">
              {title}
            </AlertDialogTitle>
            <AlertDialogDescription className="mt-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {description}
            </AlertDialogDescription>
          </div>
        </AlertDialogHeader>

        <AlertDialogFooter className="mt-5 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3">
          <AlertDialogCancel
            disabled={isSigningOut}
            className="w-full sm:w-auto h-11 sm:h-10 rounded-xl text-xs sm:text-sm font-medium border-border/80 hover:bg-muted transition-colors cursor-pointer"
          >
            Stay signed in
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
            }}
            disabled={isSigningOut}
            className="w-full sm:w-auto h-11 sm:h-10 rounded-xl text-xs sm:text-sm font-semibold bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-sm active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            {isSigningOut ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Signing out…</span>
              </>
            ) : (
              <>
                <LogOut className="h-4 w-4" />
                <span>Yes, sign out</span>
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
