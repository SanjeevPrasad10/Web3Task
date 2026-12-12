import { config } from './config';
import { Room } from './Room';
import { generateRoomCode } from './validators';

/**
 * Registry owning all active Watch Party rooms in memory.
 */
export class RoomManager {
  private readonly rooms: Map<string, Room> = new Map();

  public create(
    hostUserId: string,
    hostSocketId: string,
    hostUsername: string
  ): { ok: true; room: Room } | { ok: false; error: string } {
    if (this.rooms.size >= config.maxRooms) {
      return { ok: false, error: 'Server room capacity reached. Try again shortly.' };
    }

    let roomId = generateRoomCode();
    let attempts = 0;
    while (this.rooms.has(roomId) && attempts < 10) {
      roomId = generateRoomCode();
      attempts += 1;
    }

    if (this.rooms.has(roomId)) {
      return { ok: false, error: 'Could not allocate a unique room code. Retry.' };
    }

    const room = new Room(roomId, hostUserId, hostSocketId, hostUsername);
    this.rooms.set(roomId, room);
    return { ok: true, room };
  }

  public get(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  public delete(roomId: string): boolean {
    return this.rooms.delete(roomId);
  }

  public cleanupEmpty(): number {
    let removed = 0;
    for (const [roomId, room] of this.rooms.entries()) {
      if (room.isEmpty()) {
        this.rooms.delete(roomId);
        removed += 1;
      }
    }
    return removed;
  }

  public count(): number {
    return this.rooms.size;
  }
}
