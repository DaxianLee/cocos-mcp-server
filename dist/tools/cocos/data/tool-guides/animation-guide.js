"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.animationGuide = void 0;
exports.animationGuide = {
    desc: 'Animation editing: playback, clip properties, keyframes, tracks, events, curves, batch, presets. CRITICAL: User must open Animation panel in Creator first. Then call query_edit_info to get the active clipUuid before write operations.',
    actions: {
        // Edit mode
        query_edit_info: {
            desc: 'Query current animation edit state — CALL THIS FIRST to get the active clipUuid before any write operation',
            returns: '{isEditing, clip, node, rootNode, state}. Use clip uuid for write operations.',
            notes: [
                'If isEditing is false, user must open Animation panel in Creator and select a clip',
                'The clipUuid returned here is the one you must pass to write operations (batch/preset/create_prop etc.)',
                'clipUuid from query_clips_info may differ from the actual edit clip UUID assigned by Creator',
            ],
            example: { input: { action: 'query_edit_info' } }
        },
        enter_edit: {
            desc: 'Try to enter animation edit mode via API (may not work — user may need to use Creator UI instead)',
            params: {
                nodeUuid: { type: 'string', req: true, desc: 'Node UUID (must have Animation component)' },
                clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID to edit' },
            },
            notes: [
                'This calls scene:record-animation but the FSM transition may not persist',
                'If write operations still fail after enter_edit, user must manually open Animation panel in Creator',
            ],
            example: { input: { action: 'enter_edit', nodeUuid: '<nodeUuid>', clipUuid: '<clipUuid>' } }
        },
        exit_edit: {
            desc: 'Exit animation edit mode',
            params: {
                nodeUuid: { type: 'string', req: true, desc: 'Node UUID' },
            },
            example: { input: { action: 'exit_edit', nodeUuid: '<nodeUuid>' } }
        },
        // Playback
        play: {
            desc: 'Play animation clip from beginning',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' },
                nodeUuid: { type: 'string', desc: 'Node UUID (optional)' },
            },
            example: { input: { action: 'play', clipUuid: '<clipUuid>' } }
        },
        pause: { desc: 'Pause playback', params: { clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' } } },
        resume: { desc: 'Resume playback', params: { clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' } } },
        stop: { desc: 'Stop playback', params: { clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' } } },
        // Clip properties
        change_sample: {
            desc: 'Change clip sample rate (frames per second)',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' },
                sample: { type: 'number', req: true, desc: 'Sample rate' },
            },
            example: { input: { action: 'change_sample', clipUuid: '<clipUuid>', sample: 30 } }
        },
        change_speed: {
            desc: 'Change clip playback speed',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' },
                speed: { type: 'number', req: true, desc: 'Playback speed' },
            },
        },
        change_wrap_mode: {
            desc: 'Change clip wrap mode',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' },
                wrapMode: { type: 'number', req: true, desc: 'Wrap mode', enum: ['0=Default', '1=Normal', '2=Loop', '22=Reverse', '36=PingPong'] },
            },
        },
        // Track operations
        create_prop: {
            desc: 'Create a property track on a node',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' },
                nodePath: { type: 'string', req: true, desc: 'Node path ("/" for root)' },
                propKey: { type: 'string', req: true, desc: 'Property key (e.g. "position", "cc.Sprite.spriteFrame", "cc.UIOpacity.opacity")' },
            },
            notes: ['Requires enter_edit first'],
            example: { input: { action: 'create_prop', clipUuid: '<clipUuid>', nodePath: '/', propKey: 'position' } }
        },
        remove_prop: {
            desc: 'Remove a property track',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' },
                nodePath: { type: 'string', req: true, desc: 'Node path' },
                propKey: { type: 'string', req: true, desc: 'Property key' },
            },
        },
        // Keyframe operations
        create_key: {
            desc: 'Create a keyframe at a specific frame',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' },
                nodePath: { type: 'string', req: true, desc: 'Node path' },
                propKey: { type: 'string', req: true, desc: 'Property key' },
                frame: { type: 'number', req: true, desc: 'Frame index' },
                data: { type: 'object', desc: 'Keyframe data: {newValue: ...} e.g. {newValue: [100,200,0]} for position' },
            },
            example: { input: { action: 'create_key', clipUuid: '<clipUuid>', nodePath: '/', propKey: 'position', frame: 30, data: { newValue: [100, 200, 0] } } }
        },
        update_key: { desc: 'Update keyframes', params: { clipUuid: { type: 'string', req: true, desc: 'Clip UUID' }, nodePath: { type: 'string', req: true, desc: 'Node path' }, propKey: { type: 'string', req: true, desc: 'Property key' }, frame: { type: 'array', req: true, desc: 'Frame indices array' } } },
        remove_key: { desc: 'Remove keyframes', params: { clipUuid: { type: 'string', req: true, desc: 'Clip UUID' }, nodePath: { type: 'string', req: true, desc: 'Node path' }, propKey: { type: 'string', req: true, desc: 'Property key' }, frame: { type: 'array', req: true, desc: 'Frame indices to remove' } } },
        move_keys: { desc: 'Move keyframes by offset', params: { clipUuid: { type: 'string', req: true, desc: 'Clip UUID' }, nodePath: { type: 'string', req: true, desc: 'Node path' }, propKey: { type: 'string', req: true, desc: 'Property key' }, frame: { type: 'array', req: true, desc: 'Source frames' }, target: { type: 'number', req: true, desc: 'Offset' } } },
        copy_keys_to: { desc: 'Copy keyframes to target frame', params: { clipUuid: { type: 'string', req: true, desc: 'Clip UUID' }, nodePath: { type: 'string', req: true, desc: 'Node path' }, propKey: { type: 'string', req: true, desc: 'Property key' }, frame: { type: 'array', req: true, desc: 'Source frames' }, target: { type: 'number', req: true, desc: 'Destination frame' } } },
        spacing_keys: { desc: 'Evenly space keyframes', params: { clipUuid: { type: 'string', req: true, desc: 'Clip UUID' }, nodePath: { type: 'string', req: true, desc: 'Node path' }, propKey: { type: 'string', req: true, desc: 'Property key' }, frame: { type: 'array', req: true, desc: 'Frames to space' }, target: { type: 'number', req: true, desc: 'Spacing in frames' } } },
        clear_keys: { desc: 'Clear all keyframes on a track (keeps track)', params: { clipUuid: { type: 'string', req: true, desc: 'Clip UUID' }, nodePath: { type: 'string', req: true, desc: 'Node path' }, propKey: { type: 'string', req: true, desc: 'Property key' } } },
        // Curve editing
        modify_curve: {
            desc: 'Modify interpolation curve of a keyframe',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'Clip UUID' },
                nodePath: { type: 'string', req: true, desc: 'Node path' },
                propKey: { type: 'string', req: true, desc: 'Property key' },
                frame: { type: 'number', req: true, desc: 'Frame index' },
                data: { type: 'any', req: true, desc: 'Creator curve settings, e.g. {interpMode: 1, easingMethod: 0}. Use a scalar track such as position.x.' },
            },
        },
        // Event operations
        add_event: {
            desc: 'Add a frame event',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'Clip UUID' },
                frame: { type: 'number', req: true, desc: 'Frame index' },
                eventData: { type: 'object', req: true, desc: '{func: string, params: any[]}' },
            },
            example: { input: { action: 'add_event', clipUuid: '<clipUuid>', frame: 30, eventData: { func: 'onHit', params: ['enemy'] } } }
        },
        delete_event: { desc: 'Delete frame events', params: { clipUuid: { type: 'string', req: true, desc: 'Clip UUID' }, frame: { type: 'array', req: true, desc: 'Frame indices' } } },
        update_event: { desc: 'Update frame events', params: { clipUuid: { type: 'string', req: true, desc: 'Clip UUID' }, frame: { type: 'array', req: true, desc: 'Frame indices' }, eventData: { type: 'any', req: true, desc: 'Event data or array' } } },
        move_events: { desc: 'Move events by offset', params: { clipUuid: { type: 'string', req: true, desc: 'Clip UUID' }, frame: { type: 'array', req: true, desc: 'Source frames' }, target: { type: 'number', req: true, desc: 'Offset' } } },
        copy_events_to: { desc: 'Copy events to target frame', params: { clipUuid: { type: 'string', req: true, desc: 'Clip UUID' }, frame: { type: 'array', req: true, desc: 'Source frames' }, target: { type: 'number', req: true, desc: 'Destination frame' } } },
        // Node data operations
        remove_node: { desc: 'Remove all animation data for a node', params: { clipUuid: { type: 'string', req: true, desc: 'Clip UUID' }, nodePath: { type: 'string', req: true, desc: 'Node path' } } },
        change_node_path: { desc: 'Move animation data to a different node path', params: { clipUuid: { type: 'string', req: true, desc: 'Clip UUID' }, nodePath: { type: 'string', req: true, desc: 'Source path' }, target: { type: 'string', req: true, desc: 'Destination path' } } },
        // Query operations
        query_clips_info: {
            desc: 'List animation clips attached to a node',
            params: { nodeUuid: { type: 'string', req: true, desc: 'Node UUID' } },
            returns: 'Clip list with names and UUIDs',
            example: { input: { action: 'query_clips_info', nodeUuid: '<nodeUuid>' } }
        },
        query_clip: {
            desc: 'Query single clip details',
            params: { nodeUuid: { type: 'string', req: true, desc: 'Node UUID' }, clipUuid: { type: 'string', req: true, desc: 'Clip UUID' } },
        },
        query_clip_dump: {
            desc: 'Get full clip dump data (tracks, keyframes, events)',
            params: { nodeUuid: { type: 'string', req: true, desc: 'Node UUID' }, clipUuid: { type: 'string', req: true, desc: 'Clip UUID' } },
        },
        query_value_at_frame: {
            desc: 'Get property value at a specific frame',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'Clip UUID' },
                nodePath: { type: 'string', req: true, desc: 'Node path' },
                propKey: { type: 'string', req: true, desc: 'Property key' },
                frame: { type: 'number', req: true, desc: 'Frame index' },
            },
        },
        query_properties: {
            desc: 'Query animatable properties of a node',
            params: { nodeUuid: { type: 'string', req: true, desc: 'Node UUID' } },
            returns: 'List of animatable property paths',
        },
        query_state: { desc: 'Query current animation editor state', returns: 'Animation state info' },
        // Save
        save_clip: {
            desc: 'Save animation clip to disk',
            params: { nodeUuid: { type: 'string', req: true, desc: 'Node UUID' }, clipUuid: { type: 'string', req: true, desc: 'Clip UUID' } },
        },
        // Create new clip
        create_clip: {
            desc: 'Create a new empty AnimationClip file. Returns the UUID for use with batch_file or preset.',
            params: {
                url: { type: 'string', req: true, desc: 'db:// path (e.g. "db://assets/animations/myAnim.anim")' },
                clipName: { type: 'string', desc: 'Clip name (default: derived from filename)' },
            },
            example: { input: { action: 'create_clip', url: 'db://assets/animations/walk.anim' } },
            notes: [
                'Creates an empty .anim file with no tracks',
                'Use the returned UUID with batch_file or preset(writeMode:"file") to add animation data',
            ],
        },
        // Batch (API mode — requires edit mode)
        batch: {
            desc: 'One-call animation creation via API: pass all tracks, keyframes, events, clip properties at once. Requires animation edit mode.',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' },
                nodePath: { type: 'string', desc: 'Default node path (default: "/")' },
                data: { type: 'object', req: true, desc: '{tracks: [{propKey, keyframes: [{frame, value}]}], events: [{frame, func, params}], sample, speed, wrapMode}' },
            },
            notes: [
                'Requires animation edit mode (enter_edit or manual). Use batch_file instead if edit mode is unavailable.',
                'Tracks: propKey can be "position", "scale", "eulerAngles", "cc.Sprite.spriteFrame", "cc.UIOpacity.opacity" etc.',
                'SpriteFrame values accept db:// paths (auto-resolved to UUID)',
                'Wrap mode accepts string: "loop", "normal", "ping-pong", "reverse"',
            ],
            example: {
                input: {
                    action: 'batch', clipUuid: '<clipUuid>', nodePath: '/',
                    data: { tracks: [{ propKey: 'position', keyframes: [{ frame: 0, value: [0, 0, 0] }, { frame: 30, value: [100, 200, 0] }] }], wrapMode: 'loop' }
                }
            }
        },
        // Batch via file (NO edit mode needed)
        batch_file: {
            desc: 'Write animation directly to .anim file — NO animation edit mode needed. Recommended when enter_edit fails.',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' },
                nodePath: { type: 'string', desc: 'Default node path (default: "/")' },
                data: { type: 'object', req: true, desc: '{tracks: [{propKey, keyframes: [{frame, value}]}], events: [{frame, func, params}], sample, speed, wrapMode}' },
            },
            notes: [
                'Writes .anim file directly — does NOT require animation edit mode',
                'Same data format as batch action',
                'After writing, Creator auto-refreshes the asset. If not, reselect the node.',
                'Supports: position, scale, eulerAngles (VectorTrack), cc.UIOpacity.opacity (RealTrack)',
            ],
            example: {
                input: {
                    action: 'batch_file', clipUuid: '<clipUuid>', nodePath: '/',
                    data: { tracks: [{ propKey: 'position', keyframes: [{ frame: 0, value: [0, 0, 0] }, { frame: 30, value: [100, 200, 0] }] }], wrapMode: 'loop' }
                }
            }
        },
        // Presets
        preset_list: {
            desc: 'List all available animation presets by category',
            returns: 'Presets grouped by category: sprite, transform, effect, event, combo',
            example: { input: { action: 'preset_list' } }
        },
        preset: {
            desc: 'Create animation from preset — one call for common animations. Use writeMode:"file" to bypass edit mode.',
            params: {
                clipUuid: { type: 'string', req: true, desc: 'AnimationClip UUID' },
                preset: { type: 'string', req: true, desc: 'Preset name', enum: ['sprite_sequence', 'sprite_fade_in', 'sprite_fade_out', 'transform_move', 'transform_scale', 'transform_rotate', 'effect_blink', 'effect_bounce', 'effect_shake', 'effect_float', 'event_batch', 'combo_enter', 'combo_exit', 'combo_popup', 'combo_attention'] },
                writeMode: { type: 'string', desc: '"api" (default, requires edit mode) or "file" (writes .anim directly, no edit mode needed)' },
                duration: { type: 'number', desc: 'Duration in frames (default varies by preset)' },
                folder: { type: 'string', desc: 'Image folder for sprite_sequence' },
                images: { type: 'array', desc: 'Image paths for sprite_sequence' },
                startValue: { type: 'array', desc: 'Start value for transform presets' },
                endValue: { type: 'array', desc: 'End value for transform presets' },
                direction: { type: 'string', desc: 'Direction for combo_enter/exit: left/right/top/bottom' },
                distance: { type: 'number', desc: 'Distance for slide/float' },
                count: { type: 'number', desc: 'Repeat count for blink/shake' },
                intensity: { type: 'number', desc: 'Shake intensity' },
                events: { type: 'array', desc: 'Event array for event_batch' },
            },
            notes: [
                'Default writeMode "api" requires enter_edit first. Use writeMode:"file" to write .anim directly (no edit mode needed).',
                'Use preset_list to see all presets and their parameters',
                'Preset parameters serve as defaults — explicitly provided values always take priority',
            ],
            examples: [
                { title: 'Fade in', input: { action: 'preset', clipUuid: '<clipUuid>', preset: 'sprite_fade_in', duration: 60 } },
                { title: 'Sprite sequence', input: { action: 'preset', clipUuid: '<clipUuid>', preset: 'sprite_sequence', folder: 'db://assets/sprites/walk/' } },
                { title: 'Enter from bottom', input: { action: 'preset', clipUuid: '<clipUuid>', preset: 'combo_enter', direction: 'bottom', distance: 300 } },
            ],
        },
    },
};
