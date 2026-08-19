import { Component, StrictMode, useLayoutEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppShell } from '@/components/AppShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Toaster } from '@/components/ui/sonner';
import { t } from '@/lib/i18n';
import { answerPending, usePending, useRoute } from '@/lib/router';
import { MapEditor } from '@/screens/MapEditor';
import { Overview } from '@/screens/Overview';
import { Places } from '@/screens/Places';
import { PlacesEditor } from '@/screens/PlacesEditor';
import './index.css';

function App() {
  const route = useRoute();
  const pending = usePending();
  const map = /^#\/maps\/(\d+)$/.exec(route)?.[1];
  const places = /^#\/places\/edit(?:\/(new|place|collection)(?:\/(\d+))?)?$/.exec(route);
  const focus = !!map || !!places;
  // Before the screen is drawn, so a map does not start in the smaller window.
  useLayoutEffect(() => window.parent.nmapsFrame?.route(route, focus), [route, focus]);
  return (
    <>
      <AppShell route={route} focus={focus}>
        <Failure key={route}>{map ? <MapEditor id={Number(map)} /> : places ? <PlacesEditor open={places[1]} id={Number(places[2])} /> : route === '#/places' ? <Places /> : <Overview />}</Failure>
      </AppShell>
      <ConfirmDialog open={pending !== null} onOpenChange={(open) => { if (!open) answerPending(false); }} title={t('Leave without saving?')} description={t('Your changes will be lost.')} confirmLabel={t('Leave')} onConfirm={() => answerPending(true)} />
      <Toaster />
    </>
  );
}

class Failure extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <div role="alert" className="grid h-full place-content-center justify-items-center gap-3"><p>{t('Something went wrong.')}</p><Button onClick={() => window.location.reload()}>{t('Try again')}</Button></div>
      : this.props.children;
  }
}

createRoot(document.getElementById('nmaps')!).render(<StrictMode><App /></StrictMode>);
