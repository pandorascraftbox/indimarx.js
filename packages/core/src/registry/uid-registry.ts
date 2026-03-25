/**
 * Central UID allocator used across document parts and XML artifacts.
 */
export class UidRegistry {
  private counter = 0;

  next(prefix = 'u'): string {
    this.counter += 1;
    return `${prefix}${this.counter}`;
  }
}
