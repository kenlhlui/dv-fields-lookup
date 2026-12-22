import type * as React from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useTranslations, type Lang } from '@/i18n/utils';

interface ReadAFieldDialogProps {
  label: string;
  triggerClass: string;
  lang: Lang;
  // The slot of ReadAField.astro, rendered at build time.
  children?: React.ReactNode;
}

export default function ReadAFieldDialog({ label, triggerClass, lang, children }: ReadAFieldDialogProps) {
  const t = useTranslations(lang);

  return (
    <Dialog>
      <DialogTrigger className={triggerClass}>{label}</DialogTrigger>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-4xl"
        closeLabel={t('info.close')}
        aria-describedby={undefined}
        // The first focusable element is a link near the end; focusing it would open the popup scrolled down.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement).focus();
        }}
      >
        <DialogHeader className="pr-10">
          <DialogTitle className="text-xl font-semibold">{t('landing.readAField')}</DialogTitle>
        </DialogHeader>
        {children}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{t('info.close')}</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
