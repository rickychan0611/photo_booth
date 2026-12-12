import { modeAudioDefaults, NORMAL_PHOTO_MESSAGE, POSE_CATEGORY_NARRATION } from '../electron/sessionMode';
import { normalizePoseGuide, poseCategories } from './pose/types';
import { createBlankTemplateLayout, normalizeTemplateLayoutForClient } from './template';
import { validateScene } from './pose/validation';
import { BUNDLED_SCENES } from './pose/scenes';
import type { PoseAiProvider, PoseScene } from './pose/types';
import type { AiQueueItem, AppSettings, AudioCue, Gallery, SaveImageRequest, SaveImageResult, TemplateLayout } from './types';

const fallbackSettings: AppSettings = {
  eventName: 'PHOTO BOOTH',
  eventFolder: 'Browser preview',
  webApiBaseUrl: 'http://localhost:3000',
  supabaseUrl: '',
  supabasePublishableKey: '',
  eventId: '',
  boothSecret: '',
  staffControlQueueMode: false,
  phoneEntryEnabled: true,
  cameraId: '',
  cameraSource: 'capture-card',
  canonEnabled: false,
  canonFraming: 'cover',
  mirrorPreview: true,
  poseGuide: normalizePoseGuide(undefined),
  cameraRotation: 0,
  cameraPreviewOverlay: 'none',
  cameraControls: {},
  defaultPrinter: '',
  sizePrinters: { '4x6': 'DS-RX1', '2x6': 'DS-RX1-HalfCut' },
  stylePrinters: {
    style1: 'DS-RX1',
    style2: 'DS-RX1',
    style3: 'DS-RX1',
    style4: 'DS-RX1-HalfCut'
  },
  printerEnabled: true,
  silentPrint: false,
  adminPassword: '',
  beautyFilter: {
    enabledMode: 'print',
    previewTimeoutMs: 30000
  },
  ai: {
    provider: 'openai',
    systemPrompt: 'Create a polished photo booth AI edit. Keep the guest recognizable and preserve a clean print-ready composition.',
    thinkingLevel: 'low',
    providers: {
      openai: {
        enabled: true,
        apiKey: '',
        apiUrl: 'https://api.openai.com/v1/images/edits',
        model: 'gpt-image-2',
        size: '1024x1536',
        quality: 'low'
      },
      gemini: {
        enabled: false,
        apiKey: '',
        apiUrl: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
        model: 'gemini-3.1-flash-image-preview'
      },
      xai: {
        enabled: false,
        apiKey: '',
        apiUrl: 'https://api.x.ai/v1/images/edits',
        model: 'grok-imagine-image-quality'
      }
    },
    poseGenerator: {
      provider: 'openai',
      providers: {
        openai: { apiUrl: 'https://api.openai.com/v1/responses', model: 'gpt-5.6-luna' },
        gemini: { apiUrl: 'https://generativelanguage.googleapis.com/v1beta/interactions', model: 'gemini-3.8-flash' },
        xai: { apiUrl: 'https://api.x.ai/v1/responses', model: 'grok-4.7' }
      }
    }
  },
  audio: {
    enabled: true,
    masterVolume: 0.85,
    voiceVolume: 1,
    musicVolume: 0.35,
    sfxVolume: 0.8,
    enableHostVoice: true,
    voiceEngine: 'kokoro',
    voiceName: 'af_heart',
    speed: 1.08,
    volume: 1,
    welcomeRepeatSeconds: 10,
    cues: {
      ...modeAudioDefaults(),
      welcome: { id: 'welcome', label: 'Welcome idle loop', mode: 'host', channel: 'voice', text: 'Welcome. Touch start to begin.', filePath: '', loop: true, volume: 1, enabled: true, updatedAt: '' },
      style: { id: 'style', label: 'Choose style screen', mode: 'host', channel: 'voice', text: 'Please choose a style.', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      design: { id: 'design', label: 'Choose design screen', mode: 'host', channel: 'voice', text: 'Please choose a design.', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      people: { id: 'people', label: 'Choose pose category screen', mode: 'host', channel: 'voice', text: POSE_CATEGORY_NARRATION, filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      intro: { id: 'intro', label: 'Intro screen', mode: 'host', channel: 'voice', text: "Let's take pictures.", filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      select: { id: 'select', label: 'Photo selection screen', mode: 'host', channel: 'voice', text: 'Please choose your favorite pictures to print.', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      thanks: { id: 'thanks', label: 'Finish screen', mode: 'host', channel: 'voice', text: 'Thank you. Please pick up your print.', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shot0: { id: 'shot0', label: 'Picture 1 message', mode: 'host', channel: 'voice', text: 'Pose challenge!', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shot1: { id: 'shot1', label: 'Picture 2 message', mode: 'host', channel: 'voice', text: 'Next one!', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shot2: { id: 'shot2', label: 'Picture 3 message', mode: 'host', channel: 'voice', text: 'Looking good, now do this!', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shot3: { id: 'shot3', label: 'Picture 4 message', mode: 'host', channel: 'voice', text: 'Last one! Now...', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shot4: { id: 'shot4', label: 'Picture 5 message', mode: 'host', channel: 'voice', text: 'New pose!', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shot5: { id: 'shot5', label: 'Picture 6 message', mode: 'host', channel: 'voice', text: 'Big smile!', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shot6: { id: 'shot6', label: 'Picture 7 message', mode: 'host', channel: 'voice', text: 'Something silly!', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shot7: { id: 'shot7', label: 'Picture 8 message', mode: 'host', channel: 'voice', text: 'Strike a pose!', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shot8: { id: 'shot8', label: 'Picture 9 message', mode: 'host', channel: 'voice', text: 'One more!', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shot9: { id: 'shot9', label: 'Picture 10 message', mode: 'host', channel: 'voice', text: 'Change it up!', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shot10: { id: 'shot10', label: 'Picture 11 message', mode: 'host', channel: 'voice', text: 'Almost there!', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shot11: { id: 'shot11', label: 'Picture 12 message', mode: 'host', channel: 'voice', text: 'Final pose!', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      countdown3: { id: 'countdown3', label: 'Countdown 3', mode: 'host', channel: 'voice', text: '3', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      countdown2: { id: 'countdown2', label: 'Countdown 2', mode: 'host', channel: 'voice', text: '2', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      countdown1: { id: 'countdown1', label: 'Countdown 1', mode: 'host', channel: 'voice', text: '1', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      button: { id: 'button', label: 'Button press sound', mode: 'off', channel: 'sfx', text: '', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      shutter: { id: 'shutter', label: 'Camera shutter sound', mode: 'off', channel: 'sfx', text: '', filePath: '', loop: false, volume: 1, enabled: true, updatedAt: '' },
      backgroundMusic: { id: 'backgroundMusic', label: 'Background music loop', mode: 'off', channel: 'music', text: '', filePath: '', loop: true, volume: 1, enabled: true, updatedAt: '' }
    }
  },
  template: {
    eventName: 'PHOTO BOOTH',
    logoPath: '',
    framePath: '',
    styleVersion: 3,
    selectedTemplateId: '',
    selectedStyleId: 'style1',
    selectedDesignId: '',
    layouts: [],
    aiPresets: [],
    designs: []
  },
  workflow: {
    introMessage: "Let's take pictures!",
    introMs: 2000,
    printAutoSelectMs: 20000,
    thankYouMessage: 'THANK YOU!',
    thankYouMs: 3000,
    shots: [
      { message: 'Pose challenge!', cameraBeforeMessageMs: 0, messageMs: 1000, cameraBeforeCountdownMs: 2000 },
      { message: 'Next one!', cameraBeforeMessageMs: 0, messageMs: 1000, cameraBeforeCountdownMs: 2000 },
      { message: 'Looking good, now do this!', cameraBeforeMessageMs: 0, messageMs: 1400, cameraBeforeCountdownMs: 2000 },
      { message: 'Last one! Now...', cameraBeforeMessageMs: 0, messageMs: 1200, cameraBeforeCountdownMs: 2000 },
      { message: 'New Pose!', cameraBeforeMessageMs: 0, messageMs: 1000, cameraBeforeCountdownMs: 2000 },
      { message: 'Big Smile!', cameraBeforeMessageMs: 0, messageMs: 1000, cameraBeforeCountdownMs: 2000 },
      { message: 'Something Silly!', cameraBeforeMessageMs: 0, messageMs: 1000, cameraBeforeCountdownMs: 2000 },
      { message: 'Strike A Pose!', cameraBeforeMessageMs: 0, messageMs: 1000, cameraBeforeCountdownMs: 2000 },
      { message: 'One More!', cameraBeforeMessageMs: 0, messageMs: 1000, cameraBeforeCountdownMs: 2000 },
      { message: 'Change It Up!', cameraBeforeMessageMs: 0, messageMs: 1000, cameraBeforeCountdownMs: 2000 },
      { message: 'Almost There!', cameraBeforeMessageMs: 0, messageMs: 1000, cameraBeforeCountdownMs: 2000 },
      { message: 'Final Pose!', cameraBeforeMessageMs: 0, messageMs: 1000, cameraBeforeCountdownMs: 2000 }
    ]
  },
  printPicker: {
    showSingle: true,
    showGrid: true,
    showAi: true,
    showFuture: true
  },
  printCalibration: {
    leftBleedIn: 0.16,
    rightBleedIn: 0.16,
    topBleedIn: 0.08,
    bottomBleedIn: 0.26
  }
};

const settingsKey = 'preview-settings';
const gallery: Gallery = { originals: [], finals: [] };
const previewPhotos = new Map<string, string>();

const normalizeWorkflowSettings = (
  workflow?: Partial<AppSettings['workflow']>
): AppSettings['workflow'] => {
  const sourceShots = workflow?.shots?.length ? workflow.shots : workflow?.photo ? [workflow.photo] : [];
  const { photo: _legacyPhoto, shots: _sourceShots, ...current } = workflow ?? {};
  return {
    ...fallbackSettings.workflow,
    ...current,
    shots: fallbackSettings.workflow.shots.map((shot, index) => ({
      ...shot,
      normalMessage: NORMAL_PHOTO_MESSAGE,
      ...(sourceShots[index] ?? {})
    }))
  };
};
const aiQueue: AiQueueItem[] = [];
let photoSequence = 0;

const normalizePrinterName = (printerName = '') =>
  printerName === 'DS-RX1-HaflCut' ? 'DS-RX1-HalfCut' : printerName;

const normalizeStylePrinters = (stylePrinters: AppSettings['stylePrinters']): AppSettings['stylePrinters'] => ({
  style1: normalizePrinterName(stylePrinters.style1),
  style2: normalizePrinterName(stylePrinters.style2),
  style3: normalizePrinterName(stylePrinters.style3),
  style4: normalizePrinterName(stylePrinters.style4)
});

const normalizePrintCalibration = (calibration: Partial<AppSettings['printCalibration']>): AppSettings['printCalibration'] => ({
  leftBleedIn:
    typeof calibration.leftBleedIn === 'number'
      ? calibration.leftBleedIn
      : typeof calibration.offsetXIn === 'number'
        ? Math.max(0, -calibration.offsetXIn)
        : 0.16,
  rightBleedIn:
    typeof calibration.rightBleedIn === 'number'
      ? calibration.rightBleedIn
      : typeof calibration.bleedXIn === 'number' && typeof calibration.offsetXIn === 'number'
        ? Math.max(0, calibration.bleedXIn + calibration.offsetXIn)
        : 0.16,
  topBleedIn:
    typeof calibration.topBleedIn === 'number'
      ? calibration.topBleedIn
      : typeof calibration.offsetYIn === 'number'
        ? Math.max(0, -calibration.offsetYIn)
        : 0.08,
  bottomBleedIn:
    typeof calibration.bottomBleedIn === 'number'
      ? calibration.bottomBleedIn
      : typeof calibration.bleedYIn === 'number' && typeof calibration.offsetYIn === 'number'
        ? Math.max(0, calibration.bleedYIn + calibration.offsetYIn)
        : 0.26
});

const normalizeCameraPreviewOverlay = (value: unknown): AppSettings['cameraPreviewOverlay'] => {
  if (value === 'style1' || value === 'style2' || value === 'style3' || value === 'style4') return value;
  if (value === 'portrait-tv') return 'style1';
  if (value === 'landscape') return 'style2';
  return 'none';
};

export function installMockApi() {
  if (window.photoBooth) return;

  const readSettings = (): AppSettings => {
    const raw = window.localStorage.getItem(settingsKey);
    if (!raw) return fallbackSettings;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...fallbackSettings,
      ...parsed,
      ai: {
        ...fallbackSettings.ai,
        ...(parsed.ai ?? {}),
        thinkingLevel:
          parsed.ai?.thinkingLevel === 'none' || parsed.ai?.thinkingLevel === 'medium' || parsed.ai?.thinkingLevel === 'high'
            ? parsed.ai.thinkingLevel
            : 'low',
        providers: {
          openai: { ...fallbackSettings.ai.providers.openai, ...(parsed.ai?.providers?.openai ?? {}) },
          gemini: { ...fallbackSettings.ai.providers.gemini, ...(parsed.ai?.providers?.gemini ?? {}) },
          xai: { ...fallbackSettings.ai.providers.xai, ...(parsed.ai?.providers?.xai ?? {}) }
        },
        poseGenerator: {
          ...fallbackSettings.ai.poseGenerator,
          ...(parsed.ai?.poseGenerator ?? {}),
          providers: {
            openai: { ...fallbackSettings.ai.poseGenerator.providers.openai, ...(parsed.ai?.poseGenerator?.providers?.openai ?? {}) },
            gemini: { ...fallbackSettings.ai.poseGenerator.providers.gemini, ...(parsed.ai?.poseGenerator?.providers?.gemini ?? {}) },
            xai: { ...fallbackSettings.ai.poseGenerator.providers.xai, ...(parsed.ai?.poseGenerator?.providers?.xai ?? {}) }
          }
        }
      },
      audio: {
        ...fallbackSettings.audio,
        ...(parsed.audio ?? {}),
        cues: {
          ...fallbackSettings.audio.cues,
          ...(parsed.audio?.cues ?? {})
        }
      },
      template: {
        ...fallbackSettings.template,
        ...(parsed.template ?? {}),
        styleVersion: 3,
        selectedTemplateId: parsed.template?.selectedTemplateId ?? '',
        layouts: (parsed.template?.layouts ?? []).map((layout) => normalizeTemplateLayoutForClient(layout)),
        designs: (parsed.template?.designs ?? fallbackSettings.template.designs).map((design) => ({
          ...design,
          templateId: design.templateId ?? design.styleId ?? '',
          videoRecordingEnabled: design.videoRecordingEnabled !== false,
          workflowOverrideEnabled: Boolean(design.workflowOverrideEnabled)
        }))
      },
      sizePrinters: { ...fallbackSettings.sizePrinters, ...parsed.sizePrinters },
      workflow: normalizeWorkflowSettings(parsed.workflow),
      poseGuide: normalizePoseGuide(parsed.poseGuide),
      printPicker: { ...fallbackSettings.printPicker, ...(parsed.printPicker ?? {}) },
      cameraControls: { ...fallbackSettings.cameraControls, ...(parsed.cameraControls ?? {}) },
      cameraPreviewOverlay: normalizeCameraPreviewOverlay((parsed as { cameraPreviewOverlay?: unknown }).cameraPreviewOverlay),
      stylePrinters: normalizeStylePrinters({ ...fallbackSettings.stylePrinters, ...(parsed.stylePrinters ?? {}) }),
      printCalibration: normalizePrintCalibration({ ...fallbackSettings.printCalibration, ...(parsed.printCalibration ?? {}) })
    };
  };

  const writeSettings = (settings: AppSettings) => {
    const normalized = {
      ...settings,
      sizePrinters: { ...fallbackSettings.sizePrinters, ...settings.sizePrinters },
      defaultPrinter: normalizePrinterName(settings.defaultPrinter),
      stylePrinters: normalizeStylePrinters(settings.stylePrinters),
      workflow: normalizeWorkflowSettings(settings.workflow),
      poseGuide: normalizePoseGuide(settings.poseGuide),
      printCalibration: normalizePrintCalibration(settings.printCalibration)
    };
    window.localStorage.setItem(settingsKey, JSON.stringify(normalized));
    return normalized;
  };

  window.photoBooth = {
    onPoseLibraryChanged: callback => {
      const onStorage = (event: StorageEvent) => {
        if (event.key === null || event.key.startsWith('pose-library:pose:')) callback();
      };
      window.addEventListener('storage', onStorage);
      window.addEventListener('poses:changed', callback);
      return () => {
        window.removeEventListener('storage', onStorage);
        window.removeEventListener('poses:changed', callback);
      };
    },
    listPoses: async () => {
      const poses: PoseScene[] = [], errors: string[] = [];
      const deletedPoseIds: string[] = [];
      const prefix = 'pose-library:pose:';
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index)!;
        if (!key.startsWith(prefix)) continue;
        try {
          const value = JSON.parse(localStorage.getItem(key)!);
          if (value?.deleted === true) deletedPoseIds.push(key.slice(prefix.length));
          else poses.push(validateScene(value));
        } catch (error) { errors.push(`${key}: ${String(error)}`); }
      }
      return { poses, deletedPoseIds, errors };
    },
    savePose: async pose => {
      const valid = validateScene(pose);
      if (!poseCategories(valid).length) throw new Error('Choose a category and use a pose for at least two people.');
      localStorage.setItem(`pose-library:pose:${valid.id}`, JSON.stringify(valid));
      window.dispatchEvent(new Event('poses:changed'));
      return valid;
    },
    deletePose: async id => {
      localStorage.setItem(`pose-library:pose:${id}`, JSON.stringify({ id, deleted: true }));
      window.dispatchEvent(new Event('poses:changed'));
      return true;
    },
    exportPose: async pose => { validateScene(pose); const blob = new Blob([JSON.stringify(pose, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `${pose.id}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); return true; },
    importPoseImage: async () => new Promise(resolve => {
      const input = document.createElement('input'); input.type = 'file'; input.accept = '.webp,image/webp';
      input.oncancel = () => resolve(null);
      input.onchange = () => { const file = input.files?.[0]; if (!file) { resolve(null); return; } const reader = new FileReader(); reader.onerror = () => resolve(null); reader.onload = () => { try { const filePath = `browser-pose-image-${crypto.randomUUID()}`; localStorage.setItem(filePath, String(reader.result)); resolve({ filePath, name: file.name }); } catch { resolve(null); } }; reader.readAsDataURL(file); };
      input.click();
    }),
    importPoseAudio: async () => new Promise(resolve => {
      const input = document.createElement('input'); input.type = 'file'; input.accept = '.mp3,.wav,.ogg,.m4a';
      input.oncancel = () => resolve(null);
      input.onchange = () => { const file = input.files?.[0]; if (!file) { resolve(null); return; } const reader = new FileReader(); reader.onerror = () => resolve(null); reader.onload = () => { try { const filePath = `browser-pose-audio-${crypto.randomUUID()}`; localStorage.setItem(filePath, String(reader.result)); resolve({ filePath, name: file.name }); } catch { resolve(null); } }; reader.readAsDataURL(file); };
      input.click();
    }),
    generatePose: async request => {
      if (request.description.trim().length < 12) throw new Error('Describe the pose in a little more detail.');
      const settings = readSettings(), provider = (request.provider ?? settings.ai.poseGenerator.provider) as PoseAiProvider;
      const scene = structuredClone(BUNDLED_SCENES[0]);
      scene.id = `ai-browser-${crypto.randomUUID().slice(0, 8)}`;
      scene.name = request.description.trim().split(/[.!?]/)[0].slice(0, 60) || 'AI pose';
      scene.instruction = request.description.trim();
      scene.tags = [...new Set([...scene.tags, 'ai-generated', provider])];
      return { scene: validateScene(scene), provider, model: settings.ai.poseGenerator.providers[provider].model };
    },
    getPoseNarrationSettings: async () => ({ configured: false, voiceId: '0S5oIfi8zOZixuSj8K6n', modelId: 'eleven_v4_turbo', stability: .5, similarityBoost: .75, style: .2, speed: 1, direction: '[energetic] [happy] [Make it upbeat, fun]' }),
    updatePoseNarrationSettings: async value => ({ ...value, configured: Boolean(value.apiKey), apiKey: undefined }),
    generatePoseNarration: async () => { throw new Error('ElevenLabs narration generation is available in the Electron app.'); },
    syncPoseNarration: async () => { throw new Error('Speech alignment is available in the Electron app.'); },
    getSettings: async () => readSettings(),
    updateSettings: async (partial: Partial<AppSettings>) => {
      const current = readSettings();
      return writeSettings({
        ...current,
        ...partial,
        poseGuide: normalizePoseGuide({ ...current.poseGuide, ...partial.poseGuide }),
        template: { ...current.template, ...(partial.template ?? {}) },
        ai: {
          ...current.ai,
          ...(partial.ai ?? {}),
          providers: {
            openai: { ...current.ai.providers.openai, ...(partial.ai?.providers?.openai ?? {}) },
            gemini: { ...current.ai.providers.gemini, ...(partial.ai?.providers?.gemini ?? {}) },
            xai: { ...current.ai.providers.xai, ...(partial.ai?.providers?.xai ?? {}) }
          },
          poseGenerator: {
            ...current.ai.poseGenerator,
            ...(partial.ai?.poseGenerator ?? {}),
            providers: {
              openai: { ...current.ai.poseGenerator.providers.openai, ...(partial.ai?.poseGenerator?.providers?.openai ?? {}) },
              gemini: { ...current.ai.poseGenerator.providers.gemini, ...(partial.ai?.poseGenerator?.providers?.gemini ?? {}) },
              xai: { ...current.ai.poseGenerator.providers.xai, ...(partial.ai?.poseGenerator?.providers?.xai ?? {}) }
            }
          }
        },
        audio: {
          ...current.audio,
          ...(partial.audio ?? {}),
          cues: {
            ...current.audio.cues,
            ...(partial.audio?.cues ?? {})
          }
        },
        workflow: normalizeWorkflowSettings({
          ...current.workflow,
          ...(partial.workflow ?? {}),
          shots: partial.workflow?.shots ?? current.workflow.shots
        }),
        printPicker: { ...current.printPicker, ...(partial.printPicker ?? {}) },
        cameraControls: { ...current.cameraControls, ...(partial.cameraControls ?? {}) },
        cameraPreviewOverlay:
          partial.cameraPreviewOverlay === undefined
            ? current.cameraPreviewOverlay
            : normalizeCameraPreviewOverlay((partial as { cameraPreviewOverlay?: unknown }).cameraPreviewOverlay),
        stylePrinters: { ...current.stylePrinters, ...(partial.stylePrinters ?? {}) },
        printCalibration: normalizePrintCalibration({ ...current.printCalibration, ...(partial.printCalibration ?? {}) })
      });
    },
    onSettingsChanged: () => () => undefined,
    getCloudSyncStatus: async () => ({ state: 'disabled' as const, message: 'Cloud sync is available in Electron.' }),
    syncFromCloud: async () => ({ state: 'disabled' as const, message: 'Cloud sync is available in Electron.' }),
    uploadToCloud: async () => ({ state: 'disabled' as const, message: 'Cloud sync is available in Electron.' }),
    onCloudSyncStatus: () => () => undefined,
    exportSettings: async () => ({ ok: false, error: 'Settings export is available in Electron.' }),
    importSettings: async () => ({ ok: false, error: 'Settings import is available in Electron.' }),
    chooseFolder: async () => {
      const picker = (window as Window & { showDirectoryPicker?: () => Promise<{ name: string }> }).showDirectoryPicker;
      if (!picker) return 'Browser preview - open Electron for native folder picker';
      try {
        const handle = await picker();
        return `Browser preview - ${handle.name}`;
      } catch {
        return '';
      }
    },
    chooseImage: async () => '',
    uploadEventIdleLogo: async () => null,
    uploadAudioCue: async () => readSettings(),
    removeAudioCue: async () => readSettings(),
    uploadTemplateAudioCue: async (cue: AudioCue) => cue,
    removeTemplateAudioCue: async (cue: AudioCue) => ({ ...cue, mode: 'off', filePath: '', updatedAt: new Date().toISOString() }),
    generateHostVoiceCue: async () => ({ ok: false, settings: readSettings(), error: 'ElevenLabs generation is only available in Electron.' }),
    generateTemplateHostVoiceCue: async (cue: AudioCue) => ({
      ok: true,
      settings: readSettings(),
      cue: { ...cue, mode: 'host', filePath: `Browser preview - ${cue.id}.wav`, updatedAt: new Date().toISOString() },
      generatedPath: `Browser preview - ${cue.id}.wav`
    }),
    generateAllHostVoiceCues: async () => ({ ok: false, settings: readSettings(), error: 'ElevenLabs generation is only available in Electron.' }),
    uploadTemplate: async (request) => {
      const current = readSettings();
      const layout = current.template.layouts.find((item) => item.id === request.templateId);
      if (!layout) return null;
      const design = {
        id: `design-${Date.now()}`,
        templateId: request.templateId,
        name: request.name || 'Browser Preview Design',
        previewPath: '',
        framePath: '',
        active: true,
        usesAi: false,
        aiPresetId: '',
        videoRecordingEnabled: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      writeSettings({
        ...current,
        template: {
          ...current.template,
          selectedTemplateId: request.templateId,
          selectedDesignId: design.id,
          designs: [...current.template.designs, design]
        }
      });
      return design;
    },
    deleteTemplate: async (designId) => {
      const current = readSettings();
      writeSettings({
        ...current,
        template: {
          ...current.template,
          designs: current.template.designs.filter((design) => design.id !== designId)
        }
      });
      return true;
    },
    updateTemplate: async (design) => {
      const current = readSettings();
      writeSettings({
        ...current,
        template: {
          ...current.template,
          designs: current.template.designs.map((item) => (item.id === design.id ? design : item))
        }
      });
      return design;
    },
    updateTemplateLayout: async (layout) => {
      const current = readSettings();
      const normalized = normalizeTemplateLayoutForClient(layout);
      const layouts = current.template.layouts.some((item) => item.id === normalized.id)
        ? current.template.layouts.map((item) => (item.id === normalized.id ? normalized : item))
        : [...current.template.layouts, normalized];
      return writeSettings({
        ...current,
        template: { ...current.template, selectedTemplateId: normalized.id, layouts }
      });
    },
    uploadTemplateLayoutPreview: async () => readSettings(),
    saveTemplateSlotPreview: async () => readSettings(),
    deleteTemplateLayout: async (templateId) => {
      const current = readSettings();
      return writeSettings({
        ...current,
        template: {
          ...current.template,
          selectedTemplateId: current.template.selectedTemplateId === templateId ? '' : current.template.selectedTemplateId,
          layouts: current.template.layouts.filter((layout) => layout.id !== templateId),
          designs: current.template.designs.filter((design) => design.templateId !== templateId)
        }
      });
    },
    exportTemplate: async (templateId) => ({ ok: true, filePath: `Browser preview - ${templateId}.json` }),
    importTemplate: async () => {
      const current = readSettings();
      const layout = createBlankTemplateLayout('Imported Browser Template');
      return writeSettings({
        ...current,
        template: { ...current.template, selectedTemplateId: layout.id, layouts: [...current.template.layouts, layout] }
      });
    },
    updateTemplateAsset: async () => null,
    uploadAiPresetImage: async () => readSettings(),
    removeAiPresetImage: async () => readSettings(),
    listAiQueue: async () => aiQueue,
    retryAiQueueItem: async (itemId: string) => {
      const item = aiQueue.find((queueItem) => queueItem.id === itemId);
      if (!item) throw new Error('AI queue item not found.');
      item.status = 'failed';
      item.retryCount += 1;
      item.updatedAt = new Date().toISOString();
      return { item, fallback: true };
    },
    printAiQueueItem: async (itemId: string) => {
      const item = aiQueue.find((queueItem) => queueItem.id === itemId);
      if (!item) throw new Error('AI queue item not found.');
      item.status = 'printed';
      item.updatedAt = new Date().toISOString();
      return item;
    },
    generateAiFinal: async (request) => {
      const item: AiQueueItem = {
        id: `ai-job-${Date.now()}`,
        status: 'failed',
        templateId: request.templateId,
        styleId: request.styleId,
        designId: request.designId,
        presetId: request.presetId,
        provider: readSettings().ai.provider,
        inputPath: 'Browser preview AI input',
        resultPath: '',
        finalPath: '',
        printerName: request.printerName ?? '',
        error: 'AI generation is only available in Electron.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        requestedAt: new Date().toISOString(),
        retryCount: 0
      };
      aiQueue.unshift(item);
      return { item, fallback: true };
    },
    getImageSize: async () => ({ width: 1200, height: 1800 }),
    saveGuideTemplate: async (templateId) => `Browser preview - ${templateId}-blank-guide.png`,
    openAdmin: async () => {
      window.open(`${window.location.origin}?window=admin`, '_blank');
      return true;
    },
    openGuest: async () => {
      window.open(window.location.origin, '_blank');
      return true;
    },
    openGuestPickerPreview: async () => {
      window.open(`${window.location.origin}?preview=picker`, '_blank');
      return true;
    },
    previewPoseOnGuest: async (preview: unknown) => {
      localStorage.setItem('pose-guest-preview', JSON.stringify(preview));
      window.open(`${window.location.origin}?preview=pose`, 'pose-guest-preview');
      return true;
    },
    takePosePreview: async () => {
      const raw = localStorage.getItem('pose-guest-preview');
      localStorage.removeItem('pose-guest-preview');
      return raw ? JSON.parse(raw) : null;
    },
    setGuestCameraPaused: async () => true,
    onGuestCameraPaused: () => () => undefined,
    capturePage: async () => '',
    setGuestFullscreen: async (fullscreen: boolean) => {
      if (fullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen();
      if (!fullscreen && document.fullscreenElement) await document.exitFullscreen();
      return true;
    },
    isGuestFullscreen: async () => Boolean(document.fullscreenElement),
    onGuestFullscreenChanged: (callback: (fullscreen: boolean) => void) => {
      const listener = () => callback(Boolean(document.fullscreenElement));
      document.addEventListener('fullscreenchange', listener);
      return () => document.removeEventListener('fullscreenchange', listener);
    },
    onOpenGuestPickerPreview: () => () => undefined,
    onPreviewPose: () => () => undefined,
    listPrinters: async () => [],
    canonConnect: async () => ({ ok: false, error: 'Canon camera is only available in the Electron app.' }),
    canonLiveFrame: async () => '',
    canonPrepareCapture: async () => undefined,
    canonReleaseFocus: async () => undefined,
    canonCapture: async () => {
      throw new Error('Canon camera is only available in the Electron app.');
    },
    saveImage: async (request: SaveImageRequest): Promise<SaveImageResult> => {
      photoSequence += 1;
      const name = `${photoSequence}.png`;
      const settings = readSettings();
      const paperSize = request.paperSize ?? settings.template.layouts.find(layout => layout.id === request.templateId)?.paperSize ?? '4x6';
      const uploadPath = request.kind === 'final' && paperSize === '2x6' ? `uploads/${name}` : undefined;
      if (uploadPath) {
        const image = await new Promise<HTMLImageElement>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error('Could not read strip image.'));
          image.src = request.dataUrl;
        });
        const canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = 1800;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas is not available.');
        context.drawImage(image, 0, 0, 600, 1800);
        context.drawImage(image, 600, 0, 600, 1800);
        previewPhotos.set(name, canvas.toDataURL('image/png'));
        previewPhotos.set(uploadPath, request.dataUrl);
      } else previewPhotos.set(name, request.dataUrl);
      const saved = {
        name,
        path: name,
        thumbPath: name,
        type: request.kind,
        createdAt: new Date().toISOString(),
        templateId: request.templateId,
        styleId: request.styleId,
        designId: request.designId,
        paperSize,
        uploadPath,
        printerName: settings.sizePrinters[paperSize],
        phoneNumber: request.phoneNumber,
        photoNumber: request.photoNumber,
        eventId: request.eventId,
        ticketId: request.ticketId,
        galleryUrl: request.galleryUrl
      };
      if (request.kind === 'original') gallery.originals.unshift(saved);
      if (request.kind === 'final') gallery.finals.unshift(saved);
      return { name, path: name, paperSize, uploadPath };
    },
    updatePhotoGalleryUrl: async (filePath: string, galleryUrl: string, identity) => {
      const photo = gallery.finals.find((item) => item.path === filePath);
      if (photo) Object.assign(photo, { galleryUrl, ...identity });
      return true;
    },
    updatePhotoPhoneNumber: async (filePath: string, phoneNumber: string) => {
      const photo = gallery.finals.find((item) => item.path === filePath);
      if (photo) photo.phoneNumber = phoneNumber;
      return true;
    },
    getImageDataUrl: async filePath => previewPhotos.get(filePath) || (filePath.startsWith('project-asset:')
      ? `/project-assets/${filePath.slice('project-asset:'.length).replace(/^[/\\]+/, '')}`
      : ''),
    getAudioDataUrl: async filePath => filePath.startsWith('project-asset:')
      ? `/project-assets/${filePath.slice('project-asset:'.length).replace(/^[/\\]+/, '')}`
      : localStorage.getItem(filePath) ?? '',
    listGallery: async () => gallery,
    syncGalleryNumbers: async () => ({ updated: 0, unresolved: gallery.finals.filter(photo => photo.photoNumber == null).length }),
    uploadFinalGallery: async (request) => {
      const photo = gallery.finals.find((item) => item.path === request.finalPath);
      const galleryUrl = `http://localhost:3000${request.galleryUrl}`;
      if (photo) {
        photo.galleryUrl = galleryUrl;
        photo.photoNumber = request.photoNumber;
        photo.ticketId = request.ticketId;
        photo.phoneNumber = request.phoneNumber;
      }
      return { ok: true, galleryUrl };
    },
    getGalleryUploadStatus: async () => ({ state: 'idle', message: 'No active upload.', active: 0 } as const),
    onGalleryUploadStatus: () => () => undefined,
    setGuestBusy: () => {},
    saveSessionVideo: async () => ({ path: '', name: '' }),
    appendSessionVideoOutro: async (request: { videoPath: string }) => ({ path: request.videoPath, name: request.videoPath }),
    uploadSessionVideo: async () => ({ ok: true }),
    openFile: async () => true,
    openUrl: async () => true,
    exportFile: async (filePath: string) => filePath,
    deleteFile: async filePath => {
      const photo = gallery.finals.find(photo => photo.path === filePath);
      previewPhotos.delete(filePath);
      if (photo?.uploadPath) previewPhotos.delete(photo.uploadPath);
      gallery.finals = gallery.finals.filter(photo => photo.path !== filePath);
      gallery.originals = gallery.originals.filter(photo => photo.path !== filePath);
      return true;
    },
    printImage: async () => ({ ok: true }),
    getPrintFailures: async () => [],
    onPrintFailuresChanged: () => () => undefined,
    openPrinterSettings: async () => false
  };
}
