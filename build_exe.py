"""
Сборка HumanBody3D.exe (Windows). Нужен только встроенный в Windows компилятор C#
(.NET Framework 4), ничего скачивать не надо. Сначала запустите build.py.
    python build_exe.py
"""
import math, pathlib, struct, subprocess, zlib

ROOT = pathlib.Path(__file__).parent
CSC = r'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'

def png(size, pixel):
    raw = b''.join(b'\0' + b''.join(bytes(pixel(x, y, size)) for x in range(size)) for y in range(size))
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))

def pixel(x, y, s):
    # тёмный круг с красно-синим кольцом (артерии/вены) и светлой точкой в центре
    cx = cy = (s - 1) / 2
    r = math.hypot(x - cx, y - cy) / (s / 2)
    if r > 1: return (0, 0, 0, 0)
    a = 255 if r < 0.96 else int(255 * (1 - r) / 0.04)
    if 0.62 < r < 0.82:
        return (214, 64, 69, a) if x < cx else (64, 110, 214, a)
    if r < 0.3: return (232, 196, 170, a)
    return (32, 36, 42, a)

def ico(sizes=(16, 32, 48, 256)):
    imgs = [png(s, pixel) for s in sizes]
    out = struct.pack('<HHH', 0, 1, len(imgs))
    off = 6 + 16 * len(imgs)
    for s, d in zip(sizes, imgs):
        out += struct.pack('<BBBBHHII', s % 256, s % 256, 0, 0, 1, 32, len(d), off)
        off += len(d)
    return out + b''.join(imgs)

(ROOT / 'src' / 'icon.ico').write_bytes(ico())
subprocess.run([CSC, '/nologo', '/target:winexe', '/optimize+', '/codepage:65001',
                '/win32icon:' + str(ROOT / 'src' / 'icon.ico'),
                *(f'/resource:{ROOT / name},{name}' for name in ('index.html', 'en/index.html', 'en/here.js')),
                '/out:' + str(ROOT / 'HumanBody3D.exe'),
                str(ROOT / 'src' / 'launcher.cs')], check=True)
print('HumanBody3D.exe собран:', round((ROOT / 'HumanBody3D.exe').stat().st_size / 1024 / 1024, 2), 'МБ')
