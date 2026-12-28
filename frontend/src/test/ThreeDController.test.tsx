import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { validateModelFile } from '../modules/ThreeDController/utils/modelValidation';
import { AnimationController } from '../modules/ThreeDController/components/AnimationController';
import { ModelUploader } from '../modules/ThreeDController/components/ModelUploader';

function makeFile(content: ArrayBuffer | string, name: string, type = 'application/octet-stream'): File {
  return new File([content], name, { type });
}

describe('3D Model Validation', () => {
  it('accepts valid GLB binary magic header', async () => {
    const buf = new ArrayBuffer(16);
    const view = new DataView(buf);
    view.setUint32(0, 0x46546c67, true); // 'glTF'
    view.setUint32(4, 2, true);
    view.setUint32(8, 16, true);
    const res = await validateModelFile(makeFile(buf, 'robot.glb'));
    expect(res.ok).toBe(true);
    expect(res.format).toBe('glb');
  });

  it('rejects spoofed/corrupted GLB file', async () => {
    const res = await validateModelFile(makeFile('not-a-real-glb-file-content', 'fake.glb'));
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/Invalid GLB/i);
  });

  it('rejects unsupported file extensions and empty files', async () => {
    const badExt = await validateModelFile(makeFile('hello', 'malware.exe'));
    expect(badExt.ok).toBe(false);
    const empty = await validateModelFile(makeFile('', 'empty.obj'));
    expect(empty.ok).toBe(false);
  });

  it('rejects oversized files', async () => {
    const big = new Uint8Array(2 * 1024 * 1024); // 2 MB
    const res = await validateModelFile(makeFile(big.buffer, 'huge.obj'), 1); // 1 MB limit
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/limit/i);
  });

  it('warns when GLTF references external buffers', async () => {
    const gltf = JSON.stringify({
      asset: { version: '2.0' },
      buffers: [{ uri: 'external.bin', byteLength: 100 }],
    });
    const res = await validateModelFile(makeFile(gltf, 'scene.gltf', 'model/gltf+json'));
    expect(res.ok).toBe(true);
    expect(res.warnings.length).toBeGreaterThanOrEqual(1);
  });
});

describe('3D Studio 2.0 Components', () => {
  it('shows honest empty animation message when no clips exist', () => {
    render(
      <AnimationController
        bundle={null}
        activeClipIndex={0}
        playing={false}
        loop={true}
        speed={1}
        currentTime={0}
        duration={0}
        onSelectClip={() => {}}
        onTogglePlay={() => {}}
        onStop={() => {}}
        onToggleLoop={() => {}}
        onSpeedChange={() => {}}
        onSeek={() => {}}
      />,
    );
    expect(screen.getByText(/No embedded animations found/i)).toBeInTheDocument();
  });

  it('renders ModelUploader with drag-drop zone and starter holograms', () => {
    render(
      <ModelUploader
        bundle={null}
        loading={false}
        progress={0}
        error={null}
        warnings={[]}
        library={[]}
        onUploadFile={() => {}}
        onSelectBuiltin={() => {}}
        onRemoveCurrent={() => {}}
        onReloadLibrary={() => {}}
        onRemoveLibrary={() => {}}
        onClearLibrary={() => {}}
      />,
    );
    expect(screen.getByText(/Drop 3D Model or Browse/i)).toBeInTheDocument();
    expect(screen.getByText('Arc Reactor')).toBeInTheDocument();
  });
});
