export interface PartDefinition {
  readonly name: string;
  readonly path: string;
  readonly kind:
    | 'resource'
    | 'spread'
    | 'story'
    | 'master-spread'
    | 'meta'
    | 'tag'
    | 'backing-story';
}

/**
 * Central registry for parts that must be reflected into designmap.xml.
 */
export class PartRegistry {
  private readonly parts = new Map<string, PartDefinition>();

  register(part: PartDefinition): void {
    this.parts.set(part.path, part);
  }

  list(): PartDefinition[] {
    return [...this.parts.values()].sort((left, right) =>
      left.path.localeCompare(right.path)
    );
  }
}
