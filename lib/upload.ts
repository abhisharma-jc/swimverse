import { one } from './db';
import { fail } from './form';

/** Stores a JPEG, PNG or WebP (checked by content, not file name). Returns null when nothing was chosen. */
export async function saveImage(owner: number, file: FormDataEntryValue | null, back: string): Promise<number | null> {
  if (!file || typeof file === 'string' || !file.size) return null;
  if (file.size > 5 * 1024 * 1024) fail(back, 'Images must be 5 MB or smaller.');
  const b = Buffer.from(await file.arrayBuffer());
  const mime = b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg'
    : b.subarray(1, 4).toString() === 'PNG' ? 'image/png'
    : b.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : null;
  if (!mime) fail(back, 'Please choose a JPEG, PNG or WebP image.');
  return (await one<{ id: number }>('insert into media(owner_id,mime,bytes) values($1,$2,$3) returning id', [owner, mime, strip(b, mime)]))!.id;
}

/** Removes JPEG metadata (which can hold GPS location) before the photo is stored. */
export function strip(b: Buffer, mime: string): Buffer {
  if (mime === 'image/jpeg') {
    const out = [b.subarray(0, 2)];
    let i = 2;
    while (i + 4 <= b.length && b[i] === 0xff) {
      const marker = b[i + 1];
      if (marker === 0xda) break;
      const len = b.readUInt16BE(i + 2);
      if (!(marker === 0xe1 || marker === 0xed || marker === 0xfe)) out.push(b.subarray(i, i + 2 + len));
      i += 2 + len;
    }
    out.push(b.subarray(i));
    return Buffer.concat(out);
  }
  if (mime === 'image/png') {
    const out = [b.subarray(0, 8)];
    for (let i = 8; i + 12 <= b.length;) {
      const len = b.readUInt32BE(i), type = b.subarray(i + 4, i + 8).toString();
      if (!['eXIf', 'tEXt', 'iTXt', 'zTXt'].includes(type)) out.push(b.subarray(i, i + 12 + len));
      i += 12 + len;
    }
    return Buffer.concat(out);
  }
  const out: Buffer[] = [];
  for (let i = 12; i + 8 <= b.length;) {
    const len = b.readUInt32LE(i + 4), end = i + 8 + len + (len & 1);
    if (!['EXIF', 'XMP '].includes(b.subarray(i, i + 4).toString())) out.push(b.subarray(i, end));
    i = end;
  }
  const body = Buffer.concat(out), head = Buffer.from(b.subarray(0, 12));
  head.writeUInt32LE(body.length + 4, 4);
  return Buffer.concat([head, body]);
}

/** Removes a user's photos that no post, activity or profile uses any more. */
export async function dropOrphans(owner: number) {
  await one(`delete from media m where m.owner_id=$1
    and not exists(select 1 from posts p where p.media_id=m.id) and not exists(select 1 from activities a where a.media_id=m.id)
    and not exists(select 1 from users u where u.avatar_id=m.id or u.cover_id=m.id)`, [owner]);
}
