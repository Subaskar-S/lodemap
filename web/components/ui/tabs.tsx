'use client';
import { createContext, useContext, useId, useState } from 'react';
import { cn } from '@/lib/utils';
import type * as React from 'react';

/*
 * A small tabs primitive with the shadcn look and the WAI-ARIA tabs pattern. It replaces the Radix
 * version because Radix sets inline `style` attributes, which the Content-Security-Policy blocks
 * (ADR 0008). Arrow keys, Home and End move between tabs and select them.
 */

interface TabsContextValue {
  readonly value: string;
  readonly select: (value: string) => void;
  readonly baseId: string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs(): TabsContextValue {
  const context = useContext(TabsContext);
  if (context === null) throw new Error('Tabs parts must be used inside Tabs.');
  return context;
}

interface TabsProps extends React.ComponentProps<'div'> {
  readonly defaultValue: string;
}

function Tabs({ defaultValue, className, children, ...props }: TabsProps) {
  const [value, setValue] = useState(defaultValue);
  const baseId = useId();
  return (
    <TabsContext.Provider value={{ value, select: setValue, baseId }}>
      <div data-slot="tabs" className={cn('flex flex-col gap-2', className)} {...props}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

function TabsList({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      role="tablist"
      data-slot="tabs-list"
      className={cn(
        'border-input bg-background text-muted-foreground inline-flex w-fit items-center gap-0.5 rounded-md border p-0.5',
        className,
      )}
      {...props}
    />
  );
}

/** Moves focus to another tab of the same list and selects it. */
function moveFocus(event: React.KeyboardEvent<HTMLButtonElement>) {
  const list = event.currentTarget.parentElement;
  if (list === null) return;
  const tabs = [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const index = tabs.indexOf(event.currentTarget);
  const last = tabs.length - 1;
  const keys: Readonly<Record<string, number>> = {
    ArrowRight: index === last ? 0 : index + 1,
    ArrowLeft: index === 0 ? last : index - 1,
    Home: 0,
    End: last,
  };
  const target = keys[event.key];
  if (target === undefined) return;
  event.preventDefault();
  const next = tabs[target];
  next?.focus();
  next?.click();
}

interface TabsTriggerProps extends Omit<React.ComponentProps<'button'>, 'value'> {
  readonly value: string;
}

function TabsTrigger({ value, className, ...props }: TabsTriggerProps) {
  const tabs = useTabs();
  const selected = tabs.value === value;
  return (
    <button
      type="button"
      role="tab"
      id={`${tabs.baseId}-tab-${value}`}
      aria-selected={selected}
      aria-controls={`${tabs.baseId}-panel-${value}`}
      tabIndex={selected ? 0 : -1}
      data-slot="tabs-trigger"
      onClick={() => {
        tabs.select(value);
      }}
      onKeyDown={moveFocus}
      className={cn(
        'hover:text-foreground aria-selected:bg-primary aria-selected:text-primary-foreground inline-flex min-h-11 items-center justify-center rounded-sm px-3 text-sm font-medium whitespace-nowrap sm:min-h-8',
        className,
      )}
      {...props}
    />
  );
}

interface TabsContentProps extends Omit<React.ComponentProps<'div'>, 'value'> {
  readonly value: string;
}

function TabsContent({ value, className, ...props }: TabsContentProps) {
  const tabs = useTabs();
  return (
    <div
      role="tabpanel"
      id={`${tabs.baseId}-panel-${value}`}
      aria-labelledby={`${tabs.baseId}-tab-${value}`}
      hidden={tabs.value !== value}
      data-slot="tabs-content"
      className={cn('animate-in fade-in min-w-0 duration-200', className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
