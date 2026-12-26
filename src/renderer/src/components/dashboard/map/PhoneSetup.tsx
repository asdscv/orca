import { ExternalLink, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  ORCA_ANDROID_APK_URL,
  ORCA_IOS_APP_STORE_URL
} from '@/components/settings/mobile/mobile-downloads'
import { isMacUserAgent } from '@/app-shell/platform/user-agent-platform'
import { useTranslate } from '@/i18n/use-translate'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'

export function PhoneSetup({ name, route }: { name: string; route: string }) {
  const t = useTranslate()
  const title = t('taskAccess.phone', 'Connect phone')
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="xs" variant="ghost-inset">
          <Smartphone />
          {title}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={title} className="w-80 max-w-[calc(100vw-2rem)]">
        <div className="scrollbar-sleek max-h-[var(--radix-popover-content-available-height)] space-y-3 overflow-y-auto p-3 text-xs">
          <div className="break-words">
            <h3 className="font-semibold wrap-anywhere">{name}</h3>
            <p className="text-muted-foreground wrap-anywhere">{route}</p>
          </div>
          <ol className="ml-4 list-decimal space-y-2.5 leading-relaxed">
            <li>
              {t('taskAccess.install', 'Install Orca Mobile on your phone.')}
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <Button
                  size="xs"
                  variant="outline"
                  onClick={(event) => openAppHttpLink(ORCA_IOS_APP_STORE_URL, { event })}
                >
                  {t('taskAccess.iphone', 'iPhone')} <ExternalLink />
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={(event) => openAppHttpLink(ORCA_ANDROID_APK_URL, { event })}
                >
                  {t('taskAccess.android', 'Android APK')} <ExternalLink />
                </Button>
              </div>
            </li>
            <li>
              {t('taskAccess.getQr', 'Open the mobile pairing QR code on the computer above.')}
              {isMacUserAgent() && (
                <p className="mt-1 text-muted-foreground">
                  {t(
                    'taskAccess.helper',
                    'If you installed the helper on this Mac, press ⌘ Space and search for Orca Mobile QR.'
                  )}
                </p>
              )}
            </li>
            <li>
              {t(
                'taskAccess.scanPhone',
                'Tap “Scan QR code” in Orca Mobile. Check the computer name and connect.'
              )}
            </li>
          </ol>
          <p className="border-t pt-2 text-2xs text-muted-foreground">
            {t('taskAccess.private', 'Keep this code private. Pair each phone with its own code.')}
          </p>
        </div>
      </PopoverContent>
    </Popover>
  )
}
