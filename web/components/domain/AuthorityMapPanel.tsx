'use client';
import { AuthorityMapView } from '@/components/domain/AuthorityMapView';
import { AuthorityTable } from '@/components/domain/AuthorityTable';
import { useEvidence } from '@/components/domain/EvidenceProvider';
import { MapReadingNote } from '@/components/domain/MapReadingNote';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Finding, Report } from '@/lib/generated/report';

interface AuthorityMapPanelProps {
  readonly target: Report['target'];
  /** The findings that pass the filters. */
  readonly findings: readonly Finding[];
  /** Id of the finding the inspector shows. Leave it out when no inspector is on screen. */
  readonly selectedId?: string | undefined;
}

/** The authority map with a switch between the ring drawing and its table. */
export function AuthorityMapPanel({ target, findings, selectedId }: AuthorityMapPanelProps) {
  const { open } = useEvidence();
  return (
    <Card className="min-w-0">
      <Tabs defaultValue="ring" className="gap-3">
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Authority map</CardTitle>
          <TabsList aria-label="Map view">
            <TabsTrigger value="ring">Ring view</TabsTrigger>
            <TabsTrigger value="table">Table view</TabsTrigger>
          </TabsList>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <MapReadingNote />
          <TabsContent value="ring">
            <AuthorityMapView
              target={target}
              findings={findings}
              onSelect={open}
              selectedId={selectedId}
              showTitle={false}
            />
          </TabsContent>
          <TabsContent value="table">
            <AuthorityTable findings={findings} />
          </TabsContent>
        </CardContent>
      </Tabs>
    </Card>
  );
}
