export type DomRegionRect = { x: number; y: number; w: number; h: number };

export type DomDetectedRegion = {
  id: string;
  kind: string;
  selector: string;
  rect: DomRegionRect;
  label: string;
  styleSummary: Record<string, string>;
  thumbDataUrl?: string;
};

export function collectDomRegions(): DomDetectedRegion[];
