"use strict";
/**
 * Knowledge Handler — cocos_knowledge
 * Provides Cocos Creator knowledge base content sourced from engine source code.
 * Topics: component properties, UI design rules, layout patterns, widget strategy, node structures.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.KnowledgeHandler = void 0;
const param_validator_1 = require("../utils/param-validator");
const tool_guides_1 = require("../data/tool-guides");
const ACTION_PARAMS = {
    component_properties: { optional: ['query'] },
    ui_design_rules: {},
    layout_patterns: { optional: ['query'] },
    widget_strategy: {},
    node_structure: { optional: ['query'] },
    animation_patterns: { optional: ['query'] },
    best_practices: { optional: ['query'] },
    tool_guide: { optional: ['query'] }
};
// Knowledge base compiled from Cocos Creator v3.8.7 engine source
const COMPONENT_PROPERTIES = {
    'cc.Animation': {
        description: 'Animation component (extends __private._cocos_animation_animation_component__Animation_base)',
        properties: {
            clips: { type: 'cc.AnimationClip[]', description: 'Gets or sets clips this component governs. When set, associated animation state of each existing clip will be stopped. If the existing default clip is not in the set of new clips, default clip will be...', default: [] },
            defaultClip: { type: 'cc.AnimationClip', description: 'Gets or sets the default clip. Two clips that both have same non-empty UUID are treat as equivalent.', default: null },
            playOnLoad: { type: 'Boolean', description: 'Whether the default clip should get into playing when this components starts. Note, this field takes no effect if `crossFade()` or `play()` has been called before this component starts.', default: false },
        },
    },
    'cc.AudioSource': {
        description: 'AudioSource component (extends Component)',
        properties: {
            clip: { type: 'cc.AudioClip', description: 'The default AudioClip to be played for this audio source.', default: null },
            loop: { type: 'Boolean', description: 'Is looping enabled for this audio source?', default: false },
            playOnAwake: { type: 'Boolean', description: 'Is the autoplay enabled? <br> Note that for most platform autoplay will only start <br> after a user gesture is received, according to the latest autoplay policy: <br> https://www.chromium.org/audio-v...', default: true },
            volume: { type: 'Float', description: 'The volume of this audio source (0.0 to 1.0).<br> Note: Volume control may be ineffective on some platforms.', default: 1 },
            currentTime: { type: 'Float', description: 'Get the current playback time, in seconds.' },
        },
    },
    'cc.Billboard': {
        description: 'Billboard component (extends Component)',
        properties: {
            texture: { type: 'cc.Texture2D', description: 'Billboard纹理。', default: null },
            height: { type: 'Float', description: '高度。', default: 0 },
            width: { type: 'Float', description: '宽度。', default: 0 },
            rotation: { type: 'Float', description: 'billboard绕中心点旋转的角度', default: 0 },
            technique: { type: 'Float', description: 'technique', default: 0 },
        },
    },
    'cc.BlockInputEvents': {
        description: 'BlockInputEvents component (extends Component)',
        properties: {},
    },
    'cc.BoxCollider': {
        description: 'BoxCollider component (extends Collider)',
        properties: {
            size: { type: 'cc.Vec3', description: 'Gets or sets the size of the box, in local space.', default: { "x": 1, "y": 1, "z": 1 } },
            sharedMaterial: { type: 'cc.PhysicsMaterial', description: 'Gets or sets the physical material for this collider.', default: null },
            material: { type: 'cc.PhysicsMaterial', description: 'Gets or sets the physics material for this collider, which in Shared state will generate a new instance.' },
            isTrigger: { type: 'Boolean', description: 'Gets or sets the collider is trigger, this will be always trigger if using builtin.', default: false },
            center: { type: 'cc.Vec3', description: 'Gets or sets the center of the collider, in local space.', default: { "x": 0, "y": 0, "z": 0 } },
        },
    },
    'cc.BoxCollider2D': {
        description: 'BoxCollider2D component (extends Collider2D)',
        properties: {
            size: { type: 'cc.Size', description: 'Box size.', default: { "width": 100, "height": 100 } },
            editing: { type: 'Boolean', description: 'editing', default: false },
            tag: { type: 'Float', description: 'Tag. If a node has several collider components, you can judge which type of collider is collided according to the tag.', default: 0 },
            group: { type: 'Float', description: 'Gets or sets the group of the rigid body.', default: 1 },
            density: { type: 'Float', description: 'The density.', default: 1 },
            sensor: { type: 'Boolean', description: 'A sensor collider collects contact information but never generates a collision response', default: false },
            friction: { type: 'Float', description: 'The friction coefficient, usually in the range [0,1].', default: 0.2 },
            restitution: { type: 'Float', description: 'The restitution (elasticity) usually in the range [0,1].', default: 0 },
            offset: { type: 'cc.Vec2', description: 'Position offset', default: { "x": 0, "y": 0 } },
        },
    },
    'cc.Button': {
        description: 'Button component (extends Component)',
        properties: {
            target: { type: 'cc.Node', description: 'Transition target.<br/> When Button state changed: - Button.Transition.NONE   // Button will do nothing - Button.Transition.COLOR  // Button will change target\'s color - Button.Transition.SPRITE // Bu...', default: null },
            interactable: { type: 'Boolean', description: 'Whether the Button is disabled. If true, the Button will trigger event and do transition.', default: true },
            transition: { type: 'Enum', description: 'Transition type.', default: 0 },
            normalColor: { type: 'cc.Color', description: 'Normal state color.', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
            pressedColor: { type: 'cc.Color', description: 'Pressed state color.', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
            hoverColor: { type: 'cc.Color', description: 'Hover state color.', default: { "r": 211, "g": 211, "b": 211, "a": 255 } },
            disabledColor: { type: 'cc.Color', description: 'Disabled state color.', default: { "r": 124, "g": 124, "b": 124, "a": 255 } },
            duration: { type: 'Float', description: 'Color and Scale transition duration.', default: 0.1 },
            zoomScale: { type: 'Float', description: 'When user press the button, the button will zoom to a scale. The final scale of the button equals (button original scale * zoomScale) NOTE: Setting zoomScale less than 1 is not adviced, which could fi...', default: 1.2 },
            normalSprite: { type: 'cc.SpriteFrame', description: 'Normal state sprite.', default: null },
            pressedSprite: { type: 'cc.SpriteFrame', description: 'Pressed state sprite.', default: null },
            hoverSprite: { type: 'cc.SpriteFrame', description: 'Hover state sprite.', default: null },
            disabledSprite: { type: 'cc.SpriteFrame', description: 'Disabled state sprite.', default: null },
            clickEvents: { type: 'cc.Component.EventHandler[]', description: 'If Button is clicked, it will trigger event\'s handler.', default: [] },
        },
    },
    'cc.Camera': {
        description: 'Camera component (extends )',
        properties: {
            window: { type: 'Enum', description: 'The render window of the camera' },
            visibility: { type: 'Float', description: 'Visibility mask of the camera, declaring a set of node layers that will be visible to this camera.', default: 41943040 },
            priority: { type: 'Float', description: 'Render priority of the camera. Cameras with higher depth are rendered after cameras with lower depth.', default: 0 },
            position: { type: 'cc.Vec3', description: 'The world position of the camera' },
            forward: { type: 'cc.Vec3', description: 'The forward vector of the camera\'s look direction' },
            aperture: { type: 'Enum', description: 'Camera aperture, controls the exposure parameter.', default: 19 },
            shutter: { type: 'Enum', description: 'Camera shutter, controls the exposure parameter.', default: 7 },
            iso: { type: 'Enum', description: 'Camera ISO, controls the exposure parameter.', default: 0 },
            clearFlag: { type: 'Enum', description: 'Clearing flags of the camera, specifies which part of the framebuffer will be actually cleared every frame.' },
            clearColor: { type: 'cc.Vec3', description: 'Clearing color of the camera.', default: { "r": 51, "g": 51, "b": 51, "a": 255 } },
            clearDepth: { type: 'Float', description: 'Clearing depth of the camera.', default: 1 },
            clearStencil: { type: 'Float', description: 'Clearing stencil of the camera.', default: 0 },
            projectionType: { type: 'Enum', description: 'The projection type of the camera.' },
            orthoHeight: { type: 'Float', description: 'The viewport height of the orthogonal type camera.', default: 10 },
            fovAxis: { type: 'Enum', description: 'The axis on which the FOV would be fixed regardless of screen aspect changes.', default: 0 },
            fov: { type: 'Float', description: 'Field of view of the camera.', default: 45 },
            nearClip: { type: 'Float', description: 'Near clipping distance of the camera, should be as large as possible within acceptable range.' },
            farClip: { type: 'Float', description: 'Far clipping distance of the camera, should be as small as possible within acceptable range.' },
            viewport: { type: 'cc.Rect', description: 'The viewport rect of the camera, pre-rotated (i.e. always in identity/portrait mode) if possible.' },
            frustum: { type: 'Object', description: 'The view frustum of the camera' },
            isWindowSize: { type: 'Boolean', description: 'Whether the camera is fixed size or matching the window size.' },
            screenScale: { type: 'Float', description: 'Scale of the internal buffer size, set to 1 to keep the same with the canvas size.' },
            postProcess: { type: 'Object', description: 'postProcess', default: null },
            usePostProcess: { type: 'Boolean', description: 'usePostProcess', default: false },
            pipeline: { type: 'String', description: 'pipeline' },
            pipelineSettings: { type: 'Object', description: 'pipelineSettings' },
            cameraType: { type: 'Enum', description: 'cameraType' },
            trackingType: { type: 'Enum', description: 'trackingType' },
            cameraUsage: { type: 'Enum', description: 'cameraUsage' },
        },
    },
    'cc.Canvas': {
        description: 'Canvas component (extends RenderRoot2D)',
        properties: {
            cameraComponent: { type: 'cc.Camera', description: 'The camera component that will be aligned with this canvas', default: null },
            alignCanvasWithScreen: { type: 'Boolean', description: 'Align canvas with screen', default: true },
        },
    },
    'cc.CapsuleCollider': {
        description: 'CapsuleCollider component (extends Collider)',
        properties: {
            radius: { type: 'Float', description: 'Gets or sets the radius of the sphere on the capsule body, in local space.', default: 0.5 },
            cylinderHeight: { type: 'Float', description: 'Gets or sets the cylinder on the capsule body is at the corresponding axial height, in local space.', default: 1 },
            direction: { type: 'Enum', description: 'Gets or sets the capsule direction, in local space.', default: 1 },
            height: { type: 'Float', description: 'Gets or sets the capsule height, in local space, with the minimum value being the diameter of the sphere.' },
            sharedMaterial: { type: 'cc.PhysicsMaterial', description: 'Gets or sets the physical material for this collider.', default: null },
            material: { type: 'cc.PhysicsMaterial', description: 'Gets or sets the physics material for this collider, which in Shared state will generate a new instance.' },
            isTrigger: { type: 'Boolean', description: 'Gets or sets the collider is trigger, this will be always trigger if using builtin.', default: false },
            center: { type: 'cc.Vec3', description: 'Gets or sets the center of the collider, in local space.', default: { "x": 0, "y": 0, "z": 0 } },
        },
    },
    'cc.CircleCollider2D': {
        description: 'CircleCollider2D component (extends Collider2D)',
        properties: {
            radius: { type: 'Float', description: 'Circle radius.', default: 50 },
            editing: { type: 'Boolean', description: 'editing', default: false },
            tag: { type: 'Float', description: 'Tag. If a node has several collider components, you can judge which type of collider is collided according to the tag.', default: 0 },
            group: { type: 'Float', description: 'Gets or sets the group of the rigid body.', default: 1 },
            density: { type: 'Float', description: 'The density.', default: 1 },
            sensor: { type: 'Boolean', description: 'A sensor collider collects contact information but never generates a collision response', default: false },
            friction: { type: 'Float', description: 'The friction coefficient, usually in the range [0,1].', default: 0.2 },
            restitution: { type: 'Float', description: 'The restitution (elasticity) usually in the range [0,1].', default: 0 },
            offset: { type: 'cc.Vec2', description: 'Position offset', default: { "x": 0, "y": 0 } },
        },
    },
    'cc.DirectionalLight': {
        description: 'DirectionalLight component (extends Light)',
        properties: {
            illuminance: { type: 'Float', description: 'The light source intensity.', default: 65000 },
            shadowEnabled: { type: 'Boolean', description: 'Whether activate real time shadow.', default: false },
            shadowPcf: { type: 'Float', description: 'The shadow pcf for real time shadow.', default: 0 },
            shadowBias: { type: 'Float', description: 'The shadow map sampler offset for real time shadow.', default: 0.00001 },
            shadowNormalBias: { type: 'Float', description: 'The global normal bias for real time shadow.', default: 0 },
            shadowSaturation: { type: 'Float', description: 'The shadow color saturation for real time shadow.', default: 1 },
            shadowDistance: { type: 'Float', description: 'The potential shadow distance from the camera for real time shadow.', default: 50 },
            shadowInvisibleOcclusionRange: { type: 'Float', description: 'The occlusion range for real time shadow.', default: 200 },
            csmLevel: { type: 'Float', description: 'get or set shadow CSM level', default: 4 },
            enableCSM: { type: 'Boolean', description: 'enable csm', default: true },
            csmLayerLambda: { type: 'Float', description: 'get or set shadow CSM level ratio', default: 0.75 },
            csmOptimizationMode: { type: 'Float', description: 'get or set shadow CSM performance optimization mode', default: 2 },
            shadowFixedArea: { type: 'Boolean', description: 'Whether to use fixed area shadow in real time shadow.', default: false },
            shadowNear: { type: 'Float', description: 'The near clip plane of the shadow camera for fixed area shadow', default: 0.1 },
            shadowFar: { type: 'Float', description: 'The far clip plane of the shadow camera for fixed area shadow.', default: 10 },
            shadowOrthoSize: { type: 'Float', description: 'The orthogonal size of the shadow camera for fixed area shadow.', default: 5 },
            csmAdvancedOptions: { type: 'Boolean', description: 'Enabled shadow advanced options', default: false },
            csmLayersTransition: { type: 'Boolean', description: 'Enabled csm layers transition', default: false },
            csmTransitionRange: { type: 'Float', description: 'get or set csm layers transition range', default: 0.05 },
            color: { type: 'cc.Color', description: 'The color of the light.', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
            useColorTemperature: { type: 'Boolean', description: 'Whether to enable light color temperature.', default: false },
            colorTemperature: { type: 'Float', description: 'The light color temperature.', default: 6550 },
            visibility: { type: 'Float', description: 'Visibility mask of the light, declaring a set of node layers that will be visible to this light.', default: -325058561 },
        },
    },
    'cc.DistanceJoint2D': {
        description: 'DistanceJoint2D component (extends Joint2D)',
        properties: {
            maxLength: { type: 'Float', description: 'The max length.', default: 734.3023900274328 },
            autoCalcDistance: { type: 'Boolean', description: 'Auto calculate the distance between the connected two rigid bodies.', default: true },
            anchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the attached rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            connectedAnchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the connected rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            collideConnected: { type: 'Boolean', description: 'whether collision is turned on between two rigid bodies connected by a joint.', default: false },
            connectedBody: { type: 'cc.RigidBody2D', description: 'The jointed rigid body, null means link to a static rigid body at the world origin.', default: null },
        },
    },
    'cc.EditBox': {
        description: 'EditBox component (extends Component)',
        properties: {
            string: { type: 'String', description: 'Input string of EditBox.', default: "" },
            placeholder: { type: 'String', description: 'The display text of placeholder.', default: "label" },
            textLabel: { type: 'cc.Label', description: 'The Label component attached to the node for EditBox\'s input text label.', default: null },
            placeholderLabel: { type: 'cc.Label', description: 'The Label component attached to the node for EditBox\'s placeholder text label.', default: null },
            backgroundImage: { type: 'cc.SpriteFrame', description: 'The background image of EditBox.', default: null },
            inputFlag: { type: 'Enum', description: 'Set the input flags that are to be applied to the EditBox.', default: 5 },
            inputMode: { type: 'Enum', description: 'Set the input mode of the edit box. If you pass ANY, it will create a multiline EditBox.', default: 0 },
            returnType: { type: 'Enum', description: 'The return key type of EditBox. Note: it is meaningless for web platforms and desktop platforms.', default: 0 },
            maxLength: { type: 'Float', description: 'The maximize input length of EditBox. - If pass a value less than 0, it won\'t limit the input number of characters. - If pass 0, it doesn\'t allow input any characters.', default: 20 },
            tabIndex: { type: 'Float', description: 'Set the tabIndex of the DOM input element (only useful on Web).', default: 0 },
            editingDidBegan: { type: 'cc.Component.EventHandler[]', description: 'The event handler to be called when EditBox began to edit text.', default: [] },
            textChanged: { type: 'cc.Component.EventHandler[]', description: 'The event handler to be called when EditBox text changes.', default: [] },
            editingDidEnded: { type: 'cc.Component.EventHandler[]', description: 'The event handler to be called when EditBox edit ends.', default: [] },
            editingReturn: { type: 'cc.Component.EventHandler[]', description: 'The event handler to be called when return key is pressed. Windows is not supported.', default: [] },
        },
    },
    'cc.FixedConstraint': {
        description: 'FixedConstraint component (extends Constraint)',
        properties: {
            breakForce: { type: 'Float', description: 'The maximum force that can be applied to the constraint before it breaks.', default: 100000000 },
            breakTorque: { type: 'Float', description: 'The maximum torque that can be applied to the constraint before it breaks.', default: 100000000 },
        },
    },
    'cc.FixedJoint2D': {
        description: 'FixedJoint2D component (extends Joint2D)',
        properties: {
            frequency: { type: 'Float', description: 'The frequency.', default: 0.7 },
            dampingRatio: { type: 'Float', description: 'The damping ratio.', default: 0.5 },
            anchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the attached rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            connectedAnchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the connected rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            collideConnected: { type: 'Boolean', description: 'whether collision is turned on between two rigid bodies connected by a joint.', default: false },
            connectedBody: { type: 'cc.RigidBody2D', description: 'The jointed rigid body, null means link to a static rigid body at the world origin.', default: null },
        },
    },
    'cc.Graphics': {
        description: 'Graphics component (extends UIRenderer)',
        properties: {
            lineWidth: { type: 'Float', description: 'Current line width.', default: 1 },
            lineJoin: { type: 'Enum', description: 'Determines how two connecting segments (of lines, arcs or curves) with non-zero lengths in a shape are joined together.', default: 2 },
            lineCap: { type: 'Enum', description: 'Determines how the end points of every line are drawn.', default: 0 },
            strokeColor: { type: 'cc.Color', description: 'Brush stroke color.', default: { "r": 0, "g": 0, "b": 0, "a": 255 } },
            fillColor: { type: 'cc.Color', description: 'Fill paint color.', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
            miterLimit: { type: 'Float', description: 'Set the miter limit ratio.', default: 10 },
            color: { type: 'cc.Color', description: 'color', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
        },
    },
    'cc.HingeConstraint': {
        description: 'HingeConstraint component (extends Constraint)',
        properties: {
            pivotA: { type: 'cc.Vec3', description: 'The pivot point of the constraint in the local coordinate system of the attached rigid body.', default: { "x": 0, "y": 0, "z": 0 } },
            pivotB: { type: 'cc.Vec3', description: 'The pivot point of the constraint in the local coordinate system of the connected rigid body.', default: { "x": 0, "y": 0, "z": 0 } },
            axis: { type: 'cc.Vec3', description: 'The axis of the constraint in the local coordinate system of the attached rigid body.', default: { "x": 0, "y": 0, "z": 0 } },
            limitEnabled: { type: 'Boolean', description: 'Whether to enable the rotation limit of the hinge constraint.', default: false },
            upperLimit: { type: 'Float', description: 'The upper limit to the rotation angle of pivotB related to pivotB\'s local position.', default: 1.7976931348623157e+308 },
            lowerLimit: { type: 'Float', description: 'The lower limit to the rotation angle of pivotB related to pivotB\'s local position.', default: -1.7976931348623157e+308 },
            motorEnabled: { type: 'Boolean', description: 'Whether the motor is enabled or not.', default: false },
            motorVelocity: { type: 'Float', description: 'The rotation speed of pivotA related to pivotB.', default: 0 },
            motorForceLimit: { type: 'Float', description: 'The max drive force of the motor.', default: 0 },
        },
    },
    'cc.HingeJoint2D': {
        description: 'HingeJoint2D component (extends Joint2D)',
        properties: {
            enableLimit: { type: 'Boolean', description: 'Enable joint limit?', default: false },
            lowerAngle: { type: 'Float', description: 'The lower angle.', default: 0 },
            upperAngle: { type: 'Float', description: 'The upper angle.', default: 0 },
            enableMotor: { type: 'Boolean', description: 'Enable joint motor?', default: false },
            maxMotorTorque: { type: 'Float', description: 'The maxium torque can be applied to rigidbody to rearch the target motor speed.', default: 1000 },
            motorSpeed: { type: 'Float', description: 'The expected motor speed.', default: 0 },
            anchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the attached rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            connectedAnchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the connected rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            collideConnected: { type: 'Boolean', description: 'whether collision is turned on between two rigid bodies connected by a joint.', default: false },
            connectedBody: { type: 'cc.RigidBody2D', description: 'The jointed rigid body, null means link to a static rigid body at the world origin.', default: null },
        },
    },
    'cc.LODGroup': {
        description: 'LODGroup component (extends Component)',
        properties: {
            objectSize: { type: 'Float', description: 'Get current AABB\'s size.', default: 0 },
            LODs: { type: 'Object', description: 'Get LOD array config.', default: [] },
        },
    },
    'cc.Label': {
        description: 'Label component (extends UIRenderer)',
        properties: {
            string: { type: 'String', description: 'Content string of label.', default: "label" },
            horizontalAlign: { type: 'Enum', description: 'Horizontal Alignment of label.', default: 1 },
            verticalAlign: { type: 'Enum', description: 'Vertical Alignment of label.', default: 1 },
            actualFontSize: { type: 'Float', description: 'The actual rendering font size in shrink mode.' },
            fontSize: { type: 'Float', description: 'Font size of label.', default: 40 },
            lineHeight: { type: 'Float', description: 'Line Height of label.', default: 40 },
            spacingX: { type: 'Float', description: 'The spacing between text characters, only available in BMFont.', default: 0 },
            overflow: { type: 'Enum', description: 'Overflow of label.', default: 0 },
            enableWrapText: { type: 'Boolean', description: 'Whether auto wrap label when string width is large than label width.', default: true },
            useSystemFont: { type: 'Boolean', description: 'Whether use system font name or not.', default: true },
            fontFamily: { type: 'String', description: 'Font family of label, only take effect when useSystemFont property is true.', default: "Arial" },
            font: { type: 'cc.Font', description: 'The font of label.', default: null },
            cacheMode: { type: 'Enum', description: 'The cache mode of label. This mode only supports system fonts.', default: 0 },
            isBold: { type: 'Boolean', description: 'Whether the font is bold.', default: false },
            isItalic: { type: 'Boolean', description: 'Whether the font is italic.', default: false },
            isUnderline: { type: 'Boolean', description: 'Whether the font is underline.', default: false },
            underlineHeight: { type: 'Float', description: 'The height of underline.', default: 2 },
            enableOutline: { type: 'Boolean', description: '* Outline effect used to change the display, only for system fonts or TTF fonts. * *', default: false },
            outlineColor: { type: 'cc.Color', description: 'Outline color.', default: { "r": 0, "g": 0, "b": 0, "a": 255 } },
            outlineWidth: { type: 'Float', description: 'Change the outline width.', default: 2 },
            enableShadow: { type: 'Boolean', description: 'Shadow effect for Label component, only for system fonts or TTF fonts. Disabled when cache mode is char.', default: false },
            shadowColor: { type: 'cc.Color', description: 'Shadow color.', default: { "r": 0, "g": 0, "b": 0, "a": 255 } },
            shadowOffset: { type: 'cc.Vec2', description: 'Offset between font and shadow.', default: { "x": 2, "y": 2 } },
            shadowBlur: { type: 'Float', description: 'A non-negative float specifying the level of shadow blur.', default: 2 },
        },
    },
    'cc.LabelOutline': {
        description: 'LabelOutline component (extends Component)',
        properties: {},
    },
    'cc.LabelShadow': {
        description: 'LabelShadow component (extends Component)',
        properties: {},
    },
    'cc.Layout': {
        description: 'Layout component (extends Component)',
        properties: {
            alignHorizontal: { type: 'Boolean', description: 'Alignment horizontal. Fixed starting position in the same direction when Type is Horizontal.', default: false },
            alignVertical: { type: 'Boolean', description: 'Alignment vertical. Fixed starting position in the same direction when Type is Vertical.', default: false },
            type: { type: 'Enum', description: 'The layout type.', default: 0 },
            resizeMode: { type: 'Enum', description: 'The are three resize modes for Layout. None, resize Container and resize children.', default: 0 },
            cellSize: { type: 'cc.Size', description: 'The cell size for grid layout.', default: { "width": 40, "height": 40 } },
            startAxis: { type: 'Enum', description: 'The start axis for grid layout. If you choose horizontal, then children will layout horizontally at first, and then break line on demand. Choose vertical if you want to layout vertically at first.', default: 0 },
            paddingLeft: { type: 'Float', description: 'The left padding of layout, it only effect the layout in one direction.', default: 0 },
            paddingRight: { type: 'Float', description: 'The right padding of layout, it only effect the layout in one direction.', default: 0 },
            paddingTop: { type: 'Float', description: 'The top padding of layout, it only effect the layout in one direction.', default: 0 },
            paddingBottom: { type: 'Float', description: 'The bottom padding of layout, it only effect the layout in one direction.', default: 0 },
            spacingX: { type: 'Float', description: 'The distance in x-axis between each element in layout.', default: 0 },
            spacingY: { type: 'Float', description: 'The distance in y-axis between each element in layout.', default: 0 },
            verticalDirection: { type: 'Enum', description: 'Only take effect in Vertical layout mode. This option changes the start element\'s positioning.', default: 1 },
            horizontalDirection: { type: 'Enum', description: 'Only take effect in horizontal layout mode. This option changes the start element\'s positioning.', default: 0 },
            padding: { type: 'Float', description: 'The padding of layout, it will effect the layout in horizontal and vertical direction.' },
            constraint: { type: 'Enum', description: 'The layout constraint inside the container.', default: 0 },
            constraintNum: { type: 'Float', description: 'The limit value used by the layout constraint inside the container.', default: 2 },
            affectedByScale: { type: 'Boolean', description: 'Adjust the layout if the children scaled.', default: false },
        },
    },
    'cc.Line': {
        description: 'Line component (extends )',
        properties: {
            s: { type: 'cc.Vec3', description: 'The start point.' },
            e: { type: 'cc.Vec3', description: 'The end point.' },
        },
    },
    'cc.Mask': {
        description: 'Mask component (extends Component)',
        properties: {
            type: { type: 'Enum', description: 'The mask type.', default: 0 },
            inverted: { type: 'Boolean', description: 'Reverse mask.', default: false },
            segments: { type: 'Float', description: 'The segments for ellipse mask. TODO: remove segments, not supported by graphics', default: 64 },
            alphaThreshold: { type: 'Float', description: 'The alpha threshold.(Not supported Canvas Mode) <br/> The content is drawn only where the stencil have pixel with alpha greater than the alphaThreshold. <br/> Should be a float between 0 and 1. <br/> ...', default: 0.1 },
        },
    },
    'cc.MeshCollider': {
        description: 'MeshCollider component (extends Collider)',
        properties: {
            mesh: { type: 'cc.Mesh', description: 'Gets or sets the mesh assets referenced by this collider.', default: null },
            convex: { type: 'Boolean', description: 'Gets or sets whether the collider replaces the mesh with a convex shape.', default: false },
            sharedMaterial: { type: 'cc.PhysicsMaterial', description: 'Gets or sets the physical material for this collider.', default: null },
            material: { type: 'cc.PhysicsMaterial', description: 'Gets or sets the physics material for this collider, which in Shared state will generate a new instance.' },
            isTrigger: { type: 'Boolean', description: 'Gets or sets the collider is trigger, this will be always trigger if using builtin.', default: false },
            center: { type: 'cc.Vec3', description: 'Gets or sets the center of the collider, in local space.', default: { "x": 0, "y": 0, "z": 0 } },
        },
    },
    'cc.MeshRenderer': {
        description: 'MeshRenderer component (extends ModelRenderer)',
        properties: {
            shadowBias: { type: 'Float', description: 'Local shadow bias for real time lighting.', default: 0 },
            shadowNormalBias: { type: 'Float', description: 'local shadow normal bias for real time lighting.', default: 0 },
            shadowCastingMode: { type: 'Float', description: 'Shadow projection mode.' },
            shadowCastingModeForInspector: { type: 'Boolean', description: 'shadowCastingModeForInspector', default: false },
            receiveShadow: { type: 'Float', description: 'receive shadow.', default: 1 },
            receiveShadowForInspector: { type: 'Boolean', description: 'receiveShadowForInspector', default: true },
            mesh: { type: 'cc.Mesh', description: 'Gets or sets the mesh of the model. Note, when set, all morph targets\' weights would be reset to zero.', default: null },
            enableMorph: { type: 'Boolean', description: 'Whether to enable morph rendering.' },
            isGlobalStandardSkinObject: { type: 'Boolean', description: 'Set the Separable-SSS skin standard model component.' },
        },
    },
    'cc.MotionStreak': {
        description: 'MotionStreak component (extends UIRenderer)',
        properties: {
            preview: { type: 'Boolean', description: 'Preview the trailing effect in editor mode.', default: false },
            fadeTime: { type: 'Float', description: 'The fade time to fade.', default: 1 },
            minSeg: { type: 'Float', description: 'The minimum segment size.', default: 1 },
            stroke: { type: 'Float', description: 'The stroke\'s width.', default: 64 },
            texture: { type: 'cc.Texture2D', description: 'The texture of the MotionStreak.', default: null },
            fastMode: { type: 'Boolean', description: 'The fast Mode.', default: false },
        },
    },
    'cc.MouseJoint2D': {
        description: 'MouseJoint2D component (extends Joint2D)',
        properties: {
            target: { type: 'cc.Vec2', description: 'target' },
            frequency: { type: 'Float', description: 'The spring frequency.', default: 5 },
            dampingRatio: { type: 'Float', description: 'The damping ratio.', default: 0.7 },
            maxForce: { type: 'Float', description: 'The maximum force.', default: 1000 },
            anchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the attached rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            connectedAnchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the connected rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            collideConnected: { type: 'Boolean', description: 'whether collision is turned on between two rigid bodies connected by a joint.', default: false },
            connectedBody: { type: 'cc.RigidBody2D', description: 'The jointed rigid body, null means link to a static rigid body at the world origin.', default: null },
        },
    },
    'cc.PageView': {
        description: 'PageView component (extends ScrollView)',
        properties: {
            sizeMode: { type: 'Enum', description: 'Specify the size type of each page in PageView.', default: 0 },
            direction: { type: 'Enum', description: 'The page view direction.', default: 0 },
            scrollThreshold: { type: 'Float', description: 'The scroll threshold value, when drag exceeds this value, release the next page will automatically scroll, less than the restore.', default: 0.5 },
            pageTurningEventTiming: { type: 'Float', description: 'Change the PageTurning event timing of PageView.', default: 0.1 },
            indicator: { type: 'cc.PageViewIndicator', description: 'The Page View Indicator.', default: null },
            autoPageTurningThreshold: { type: 'Float', description: 'Auto page turning velocity threshold. When users swipe the PageView quickly, it will calculate a velocity based on the scroll distance and time, if the calculated velocity is larger than the threshold...', default: 100 },
            verticalScrollBar: { type: 'cc.ScrollBar', description: 'The vertical scrollbar reference.', default: null },
            horizontalScrollBar: { type: 'cc.ScrollBar', description: 'The horizontal scrollbar reference.', default: null },
            horizontal: { type: 'Boolean', description: 'Enable horizontal scroll.', default: true },
            vertical: { type: 'Boolean', description: 'Enable vertical scroll.', default: true },
            cancelInnerEvents: { type: 'Boolean', description: 'If cancelInnerEvents is set to true, the scroll behavior will cancel touch events on inner content nodes It\'s set to true by default.', default: true },
            scrollEvents: { type: 'cc.Component.EventHandler[]', description: 'ScrollView events callback.', default: [] },
            pageTurningSpeed: { type: 'Float', description: 'The time required to turn over a page, unit: second.', default: 0.3 },
            pageEvents: { type: 'cc.Component.EventHandler[]', description: 'PageView events callback.', default: [] },
            bounceDuration: { type: 'Float', description: 'The elapse time of bouncing back. A value of 0 will bounce back immediately.', default: 1 },
            brake: { type: 'Float', description: 'It determines how quickly the content stop moving. A value of 1 will stop the movement immediately. A value of 0 will never stop the movement until it reaches to the boundary of scrollview.', default: 0.5 },
            elastic: { type: 'Boolean', description: 'When elastic is set, the content will be bounce back when move out of boundary.', default: true },
            inertia: { type: 'Boolean', description: 'When inertia is set, the content will continue to move when touch ended.', default: true },
            content: { type: 'cc.Node', description: 'This is a reference to the UI element to be scrolled.', default: null },
        },
    },
    'cc.PageViewIndicator': {
        description: 'PageViewIndicator component (extends Component)',
        properties: {
            spriteFrame: { type: 'cc.SpriteFrame', description: 'The spriteFrame for each element.', default: null },
            direction: { type: 'Enum', description: 'The location direction of PageViewIndicator.', default: 0 },
            cellSize: { type: 'cc.Size', description: 'The cellSize for each element.', default: { "width": 20, "height": 20 } },
            spacing: { type: 'Float', description: 'The distance between each element.', default: 0 },
        },
    },
    'cc.ParticleSystem': {
        description: 'ParticleSystem component (extends ModelRenderer)',
        properties: {
            capacity: { type: 'Float', description: 'Maximum particle capacity to generate.' },
            startColor: { type: 'Enum', description: 'The initial color of the particle.' },
            scaleSpace: { type: 'Enum', description: 'The space of particle scaling.' },
            startSize3D: { type: 'Boolean', description: 'Whether to modify particle size on XYZ axis.' },
            startSizeX: { type: 'Enum', description: 'The initial X size of the particle.' },
            startSizeY: { type: 'Enum', description: 'The initial Y size of the particle.' },
            startSizeZ: { type: 'Enum', description: 'The initial Z size of the particle.' },
            startSpeed: { type: 'Enum', description: 'The initial velocity of the particle.' },
            startRotation3D: { type: 'Boolean', description: 'Whether to modify particle rotation on XYZ axis.' },
            startRotationX: { type: 'Enum', description: 'The initial rotation angle of the particle on X axis.' },
            startRotationY: { type: 'Enum', description: 'The initial rotation angle of the particle on Y axis.' },
            startRotationZ: { type: 'Enum', description: 'The initial rotation angle of the particle on Z axis.' },
            startDelay: { type: 'Enum', description: 'The time delay to start emission after the particle system starts running.' },
            startLifetime: { type: 'Enum', description: 'Particle life time.' },
            duration: { type: 'Float', description: 'Particle system duration time.' },
            loop: { type: 'Boolean', description: 'Whether the particle system is looping.' },
            prewarm: { type: 'Boolean', description: 'Play one round before start this particle system.' },
            simulationSpace: { type: 'Float', description: 'The simulation space of the particle system, it could be world, local or custom.' },
            simulationSpeed: { type: 'Float', description: 'The simulation speed of the particle system.' },
            playOnAwake: { type: 'Boolean', description: 'Automatically start playing after particle system initialized.' },
            gravityModifier: { type: 'Enum', description: 'The gravity of the particle system.' },
            rateOverTime: { type: 'Enum', description: 'The value curve of emission rate over time.' },
            rateOverDistance: { type: 'Enum', description: 'The value curve of emission rate over distance.' },
            bursts: { type: 'Object', description: 'Burst triggers of the particle system.' },
            renderCulling: { type: 'Boolean', description: 'Enable particle culling switch. Open it to enable particle culling. If enabled will generate emitter bounding box and emitters outside the frustum will be culled.' },
            cullingMode: { type: 'Float', description: 'Particle culling mode option. Includes pause, pause and catchup, always simulate.' },
            aabbHalfX: { type: 'Float', description: 'Particle bounding box half width.' },
            aabbHalfY: { type: 'Float', description: 'Particle bounding box half height.' },
            aabbHalfZ: { type: 'Float', description: 'Particle bounding box half depth.' },
            dataCulling: { type: 'Boolean', description: 'Culling module data before serialize.' },
            sharedMaterials: { type: 'Object', description: 'sharedMaterials' },
        },
    },
    'cc.ParticleSystem2D': {
        description: 'ParticleSystem2D component (extends UIRenderer)',
        properties: {
            custom: { type: 'Boolean', description: 'If set custom to true, then use custom properties instead of read particle file.', default: false },
            file: { type: 'cc.ParticleAsset', description: 'The plist file.', default: null },
            spriteFrame: { type: 'cc.SpriteFrame', description: 'SpriteFrame used for particles display', default: null },
            totalParticles: { type: 'Float', description: 'Maximum particles of the system.', default: 150 },
            duration: { type: 'Float', description: 'How many seconds the emitter wil run. -1 means \'forever\'.', default: -1 },
            emissionRate: { type: 'Float', description: 'Emission rate of the particles.', default: 10 },
            life: { type: 'Float', description: 'Life of each particle setter.', default: 1 },
            lifeVar: { type: 'Float', description: 'Variation of life.', default: 0 },
            startColor: { type: 'cc.Color', description: 'Start color of each particle.', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
            startColorVar: { type: 'cc.Color', description: 'Variation of the start color.', default: { "r": 0, "g": 0, "b": 0, "a": 0 } },
            color: { type: 'cc.Color', description: 'color', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
            endColor: { type: 'cc.Color', description: 'Ending color of each particle.', default: { "r": 255, "g": 255, "b": 255, "a": 0 } },
            endColorVar: { type: 'cc.Color', description: 'Variation of the end color.', default: { "r": 0, "g": 0, "b": 0, "a": 0 } },
            angle: { type: 'Float', description: 'Angle of each particle setter.', default: 90 },
            angleVar: { type: 'Float', description: 'Variation of angle of each particle setter.', default: 20 },
            startSize: { type: 'Float', description: 'Start size in pixels of each particle.', default: 50 },
            startSizeVar: { type: 'Float', description: 'Variation of start size in pixels.', default: 0 },
            endSize: { type: 'Float', description: 'End size in pixels of each particle.', default: 0 },
            endSizeVar: { type: 'Float', description: 'Variation of end size in pixels.', default: 0 },
            startSpin: { type: 'Float', description: 'Start angle of each particle.', default: 0 },
            startSpinVar: { type: 'Float', description: 'Variation of start angle.', default: 0 },
            endSpin: { type: 'Float', description: 'End angle of each particle.', default: 0 },
            endSpinVar: { type: 'Float', description: 'Variation of end angle.', default: 0 },
            sourcePos: { type: 'cc.Vec2', description: 'Source position of the emitter.', default: { "x": 0, "y": 0 } },
            posVar: { type: 'cc.Vec2', description: 'Variation of source position.', default: { "x": 0, "y": 0 } },
            positionType: { type: 'Float', description: 'Particles movement type.', default: 0 },
            preview: { type: 'Boolean', description: 'Preview particle system effect.', default: true },
            emitterMode: { type: 'Float', description: 'Particles emitter modes.', default: 0 },
            gravity: { type: 'cc.Vec2', description: 'Gravity of the emitter.', default: { "x": 0, "y": 0 } },
            speed: { type: 'Float', description: 'Speed of the emitter.', default: 180 },
            speedVar: { type: 'Float', description: 'Variation of the speed.', default: 50 },
            tangentialAccel: { type: 'Float', description: 'Tangential acceleration of each particle. Only available in \'Gravity\' mode.', default: 80 },
            tangentialAccelVar: { type: 'Float', description: 'Variation of the tangential acceleration.', default: 0 },
            radialAccel: { type: 'Float', description: 'Acceleration of each particle. Only available in \'Gravity\' mode.', default: 0 },
            radialAccelVar: { type: 'Float', description: 'Variation of the radial acceleration.', default: 0 },
            rotationIsDir: { type: 'Boolean', description: 'Indicate whether the rotation of each particle equals to its direction. Only available in \'Gravity\' mode.', default: false },
            startRadius: { type: 'Float', description: 'Starting radius of the particles. Only available in \'Radius\' mode.', default: 0 },
            startRadiusVar: { type: 'Float', description: 'Variation of the starting radius.', default: 0 },
            endRadius: { type: 'Float', description: 'Ending radius of the particles. Only available in \'Radius\' mode.', default: 0 },
            endRadiusVar: { type: 'Float', description: 'Variation of the ending radius.', default: 0 },
            rotatePerS: { type: 'Float', description: 'Number of degrees to rotate a particle around the source pos per second. Only available in \'Radius\' mode.', default: 0 },
            rotatePerSVar: { type: 'Float', description: 'Variation of the degrees to rotate a particle around the source pos per second.', default: 0 },
            aspectRatio: { type: 'Float', description: 'aspectRatio' },
            playOnLoad: { type: 'Boolean', description: 'If set to true, the particle system will automatically start playing on onLoad.', default: true },
            autoRemoveOnFinish: { type: 'Boolean', description: 'Indicate whether the owner node will be auto-removed when it has no particles left.', default: false },
        },
    },
    'cc.PointLight': {
        description: 'PointLight component (extends Light)',
        properties: {
            luminousFlux: { type: 'Float', description: 'Luminous flux of the light.', default: 75555.55555555556 },
            luminance: { type: 'Float', description: 'Luminance of the light.', default: 1913.8445799108247 },
            term: { type: 'Float', description: 'The photometric term currently being used.', default: 0 },
            range: { type: 'Float', description: 'Range of the light.', default: 1 },
            color: { type: 'cc.Color', description: 'The color of the light.', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
            useColorTemperature: { type: 'Boolean', description: 'Whether to enable light color temperature.', default: false },
            colorTemperature: { type: 'Float', description: 'The light color temperature.', default: 6550 },
            visibility: { type: 'Float', description: 'Visibility mask of the light, declaring a set of node layers that will be visible to this light.', default: -325058561 },
        },
    },
    'cc.PointToPointConstraint': {
        description: 'PointToPointConstraint component (extends Constraint)',
        properties: {
            pivotA: { type: 'cc.Vec3', description: 'The pivot point of the constraint in the local coordinate system of the attached rigid body.', default: { "x": 0, "y": 0, "z": 0 } },
            pivotB: { type: 'cc.Vec3', description: 'The pivot point of the constraint in the local coordinate system of the connected rigid body.', default: { "x": 0, "y": 0, "z": 0 } },
        },
    },
    'cc.PolygonCollider2D': {
        description: 'PolygonCollider2D component (extends Collider2D)',
        properties: {
            threshold: { type: 'Float', description: 'threshold', default: 1 },
            points: { type: 'cc.Vec2[]', description: 'Polygon points.', default: [] },
            editing: { type: 'Boolean', description: 'editing', default: false },
            tag: { type: 'Float', description: 'Tag. If a node has several collider components, you can judge which type of collider is collided according to the tag.', default: 0 },
            group: { type: 'Float', description: 'Gets or sets the group of the rigid body.', default: 1 },
            density: { type: 'Float', description: 'The density.', default: 1 },
            sensor: { type: 'Boolean', description: 'A sensor collider collects contact information but never generates a collision response', default: false },
            friction: { type: 'Float', description: 'The friction coefficient, usually in the range [0,1].', default: 0.2 },
            restitution: { type: 'Float', description: 'The restitution (elasticity) usually in the range [0,1].', default: 0 },
            offset: { type: 'cc.Vec2', description: 'Position offset', default: { "x": 0, "y": 0 } },
        },
    },
    'cc.ProgressBar': {
        description: 'ProgressBar component (extends Component)',
        properties: {
            barSprite: { type: 'cc.Sprite', description: 'The targeted Sprite which will be changed progressively.', default: null },
            mode: { type: 'Enum', description: 'The progress mode, there are two modes supported now: horizontal and vertical.', default: 0 },
            totalLength: { type: 'Float', description: 'The total width or height of the bar sprite.', default: 1 },
            progress: { type: 'Float', description: 'The current progress of the bar sprite. The valid value is between 0-1.', default: 0.1 },
            reverse: { type: 'Boolean', description: 'Whether reverse the progress direction of the bar sprite.', default: false },
        },
    },
    'cc.ReflectionProbe': {
        description: 'ReflectionProbe component (extends Component)',
        properties: {
            size: { type: 'cc.Vec3', description: 'Gets or sets the size of the box', default: { "x": 1, "y": 1, "z": 1 } },
            probeType: { type: 'Enum', description: 'Environment reflection or plane reflection.', default: 0 },
            resolution: { type: 'Float', description: 'set render texture size', default: 256 },
            clearFlag: { type: 'Float', description: 'Clearing flags of the camera, specifies which part of the framebuffer will be actually cleared every frame.', default: 14 },
            backgroundColor: { type: 'cc.Color', description: 'Clearing color of the camera.', default: { "r": 0, "g": 0, "b": 0, "a": 255 } },
            visibility: { type: 'Float', description: 'Visibility mask, declaring a set of node layers that will be visible to this camera.', default: -325058561 },
            sourceCamera: { type: 'Enum', description: 'The camera to render planar reflections, specified by the user', default: null },
            fastBake: { type: 'Boolean', description: 'fast bake no convolution.', default: false },
            cubemap: { type: 'cc.TextureCube', description: 'cubemap', default: null },
            previewSphere: { type: 'cc.Node', description: 'Reflection probe cube mode preview sphere' },
            previewPlane: { type: 'cc.Node', description: 'Reflection probe planar mode preview plane' },
        },
    },
    'cc.RelativeJoint2D': {
        description: 'RelativeJoint2D component (extends Joint2D)',
        properties: {
            maxForce: { type: 'Float', description: 'The maximum force can be applied to rigidbody.', default: 5 },
            maxTorque: { type: 'Float', description: 'The maximum torque can be applied to rigidbody.', default: 0.7 },
            correctionFactor: { type: 'Float', description: 'The position correction factor in the range [0,1].', default: 0.3 },
            linearOffset: { type: 'cc.Vec2', description: 'The linear offset from connected rigidbody to rigidbody.', default: { "x": -640, "y": -360 } },
            angularOffset: { type: 'Float', description: 'The angular offset from connected rigidbody to rigidbody.', default: 0 },
            autoCalcOffset: { type: 'Boolean', description: 'Auto calculate the angularOffset and linearOffset between the connected two rigid bodies.', default: true },
            anchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the attached rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            connectedAnchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the connected rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            collideConnected: { type: 'Boolean', description: 'whether collision is turned on between two rigid bodies connected by a joint.', default: false },
            connectedBody: { type: 'cc.RigidBody2D', description: 'The jointed rigid body, null means link to a static rigid body at the world origin.', default: null },
        },
    },
    'cc.RichText': {
        description: 'RichText component (extends Component)',
        properties: {
            string: { type: 'String', description: 'Content string of RichText.', default: "<color=#00ff00>Rich</color><color=#0fffff>Text</color>" },
            horizontalAlign: { type: 'Enum', description: 'Horizontal Alignment of each line in RichText.', default: 0 },
            verticalAlign: { type: 'Enum', description: 'Vertical Alignment of each line in RichText.', default: 0 },
            fontSize: { type: 'Float', description: 'Font size of RichText.', default: 40 },
            fontColor: { type: 'cc.Color', description: 'Font color of RichText. Works when the text content does not have a color parameter set. Transparency cascade is not supported.', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
            fontFamily: { type: 'String', description: 'Custom System font of RichText.', default: "Arial" },
            font: { type: 'cc.Font', description: 'Custom System font of RichText.', default: null },
            useSystemFont: { type: 'Boolean', description: 'Whether to use system font name or not.', default: true },
            cacheMode: { type: 'Enum', description: 'The cache mode of label. This mode only supports system fonts.', default: 0 },
            maxWidth: { type: 'Float', description: 'The maximize width of the RichText.', default: 0 },
            lineHeight: { type: 'Float', description: 'Line Height of RichText.', default: 40 },
            imageAtlas: { type: 'cc.SpriteAtlas', description: 'The image atlas for the img tag. For each src value in the img tag, there should be a valid spriteFrame in the image atlas.', default: null },
            handleTouchEvent: { type: 'Boolean', description: 'Once checked, the RichText will block all input events (mouse and touch) within the bounding box of the node, preventing the input from penetrating into the underlying node.', default: true },
        },
    },
    'cc.RigidBody': {
        description: 'RigidBody component (extends Component)',
        properties: {
            group: { type: 'Float', description: 'Gets or sets the group of the rigid body.', default: 1 },
            type: { type: 'Enum', description: 'Gets or sets the type of rigid body.', default: 1 },
            mass: { type: 'Float', description: 'Gets or sets the mass of the rigid body.', default: 1 },
            allowSleep: { type: 'Boolean', description: 'Gets or sets whether hibernation is allowed.', default: true },
            linearDamping: { type: 'Float', description: 'Gets or sets linear damping.', default: 0.1 },
            angularDamping: { type: 'Float', description: 'Gets or sets the rotation damping.', default: 0.1 },
            useGravity: { type: 'Boolean', description: 'Gets or sets whether a rigid body uses gravity.', default: true },
            linearFactor: { type: 'cc.Vec3', description: 'Gets or sets the linear velocity factor that can be used to control the scaling of the velocity in each axis direction.', default: { "x": 1, "y": 1, "z": 1 } },
            angularFactor: { type: 'cc.Vec3', description: 'Gets or sets the rotation speed factor that can be used to control the scaling of the rotation speed in each axis direction.', default: { "x": 1, "y": 1, "z": 1 } },
            sleepThreshold: { type: 'Float', description: 'Gets or sets the speed threshold for going to sleep.' },
            useCCD: { type: 'Boolean', description: 'Turning on or off continuous collision detection.' },
            isStatic: { type: 'Boolean', description: 'Gets or sets whether the rigid body is static.' },
            isDynamic: { type: 'Boolean', description: 'Gets or sets whether the rigid body moves through physical dynamics.' },
            isKinematic: { type: 'Boolean', description: 'Gets or sets whether a rigid body is controlled by users.' },
        },
    },
    'cc.RigidBody2D': {
        description: 'RigidBody2D component (extends Component)',
        properties: {
            group: { type: 'Float', description: 'Gets or sets the group of the rigid body.', default: 1 },
            enabledContactListener: { type: 'Boolean', description: 'enabledContactListener', default: false },
            bullet: { type: 'Boolean', description: 'Is this a fast moving body that should be prevented from tunneling through other moving bodies? Note : - All bodies are prevented from tunneling through kinematic and static bodies. This setting is on...', default: false },
            type: { type: 'Enum', description: 'Rigidbody type : Static, Kinematic, Dynamic or Animated.', default: 2 },
            allowSleep: { type: 'Boolean', description: 'Set this flag to false if this body should never fall asleep. Note that this increases CPU usage.', default: true },
            gravityScale: { type: 'Float', description: 'Scale the gravity applied to this body.', default: 1 },
            linearDamping: { type: 'Float', description: 'Linear damping is use to reduce the linear velocity. The damping parameter can be larger than 1, but the damping effect becomes sensitive to the time step when the damping parameter is large.', default: 0 },
            angularDamping: { type: 'Float', description: 'Angular damping is use to reduce the angular velocity. The damping parameter can be larger than 1 but the damping effect becomes sensitive to the time step when the damping parameter is large.', default: 0 },
            linearVelocity: { type: 'cc.Vec2', description: 'The linear velocity of the body\'s origin in world co-ordinates.', default: { "x": 0, "y": 0 } },
            angularVelocity: { type: 'Float', description: 'The angular velocity of the body in radians/second.', default: 0 },
            fixedRotation: { type: 'Boolean', description: 'Should this body be prevented from rotating?', default: false },
            awakeOnLoad: { type: 'Boolean', description: 'Whether to wake up this rigid body during initialization.', default: true },
        },
    },
    'cc.SafeArea': {
        description: 'SafeArea component (extends Component)',
        properties: {
            symmetric: { type: 'Boolean', description: 'symmetric', default: true },
        },
    },
    'cc.ScrollView': {
        description: 'ScrollView component (extends ViewGroup)',
        properties: {
            bounceDuration: { type: 'Float', description: 'The elapse time of bouncing back. A value of 0 will bounce back immediately.', default: 1 },
            brake: { type: 'Float', description: 'It determines how quickly the content stop moving. A value of 1 will stop the movement immediately. A value of 0 will never stop the movement until it reaches to the boundary of scrollview.', default: 0.5 },
            elastic: { type: 'Boolean', description: 'When elastic is set, the content will be bounce back when move out of boundary.', default: true },
            inertia: { type: 'Boolean', description: 'When inertia is set, the content will continue to move when touch ended.', default: true },
            content: { type: 'cc.Node', description: 'This is a reference to the UI element to be scrolled.', default: null },
            horizontal: { type: 'Boolean', description: 'Enable horizontal scroll.', default: true },
            horizontalScrollBar: { type: 'cc.ScrollBar', description: 'The horizontal scrollbar reference.', default: null },
            vertical: { type: 'Boolean', description: 'Enable vertical scroll.', default: true },
            verticalScrollBar: { type: 'cc.ScrollBar', description: 'The vertical scrollbar reference.', default: null },
            cancelInnerEvents: { type: 'Boolean', description: 'If cancelInnerEvents is set to true, the scroll behavior will cancel touch events on inner content nodes It\'s set to true by default.', default: true },
            scrollEvents: { type: 'cc.Component.EventHandler[]', description: 'ScrollView events callback.', default: [] },
        },
    },
    'cc.SkeletalAnimation': {
        description: 'SkeletalAnimation component (extends Animation)',
        properties: {
            sockets: { type: 'Object', description: 'The joint sockets this animation component maintains.<br> Sockets have to be registered here before attaching custom nodes to animated joints.', default: [] },
            useBakedAnimation: { type: 'Boolean', description: 'Whether to bake animations. Default to true,<br> which substantially increases performance while making all animations completely fixed.<br> Dynamically changing this property will take effect when pl...', default: true },
            clips: { type: 'cc.AnimationClip[]', description: 'Gets or sets clips this component governs. When set, associated animation state of each existing clip will be stopped. If the existing default clip is not in the set of new clips, default clip will be...', default: [] },
            defaultClip: { type: 'cc.AnimationClip', description: 'Gets or sets the default clip. Two clips that both have same non-empty UUID are treat as equivalent.', default: null },
            playOnLoad: { type: 'Boolean', description: 'Whether the default clip should get into playing when this components starts. Note, this field takes no effect if `crossFade()` or `play()` has been called before this component starts.', default: false },
        },
    },
    'cc.SkinnedMeshRenderer': {
        description: 'SkinnedMeshRenderer component (extends MeshRenderer)',
        properties: {
            skeleton: { type: 'cc.Skeleton', description: 'The skeleton asset.', default: null },
            skinningRoot: { type: 'cc.Node', description: 'The skinning root. (The node where the controlling Animation is located)', default: null },
            associatedAnimation: { type: 'cc.SkeletalAnimation', description: 'Set associated animation.' },
            shadowBias: { type: 'Float', description: 'Local shadow bias for real time lighting.', default: 0 },
            shadowNormalBias: { type: 'Float', description: 'local shadow normal bias for real time lighting.', default: 0 },
            shadowCastingMode: { type: 'Float', description: 'Shadow projection mode.' },
            shadowCastingModeForInspector: { type: 'Boolean', description: 'shadowCastingModeForInspector', default: false },
            receiveShadow: { type: 'Float', description: 'receive shadow.', default: 1 },
            receiveShadowForInspector: { type: 'Boolean', description: 'receiveShadowForInspector', default: true },
            mesh: { type: 'cc.Mesh', description: 'Gets or sets the mesh of the model. Note, when set, all morph targets\' weights would be reset to zero.', default: null },
            enableMorph: { type: 'Boolean', description: 'Whether to enable morph rendering.' },
            isGlobalStandardSkinObject: { type: 'Boolean', description: 'Set the Separable-SSS skin standard model component.' },
        },
    },
    'cc.Slider': {
        description: 'Slider component (extends Component)',
        properties: {
            handle: { type: 'cc.Sprite', description: 'The "handle" part of the slider.', default: null },
            direction: { type: 'Float', description: 'The slider direction.', default: 0 },
            progress: { type: 'Float', description: 'The current progress of the slider. The valid value is between 0-1.', default: 0.1 },
            slideEvents: { type: 'cc.Component.EventHandler[]', description: 'The slider slide events\' callback array.', default: [] },
        },
    },
    'cc.SliderJoint2D': {
        description: 'SliderJoint2D component (extends Joint2D)',
        properties: {
            angle: { type: 'Float', description: 'Slide direction.', default: -150.64224645720873 },
            autoCalcAngle: { type: 'Boolean', description: 'Auto calculate slide direction according to the slide direction.', default: true },
            enableMotor: { type: 'Boolean', description: 'Enable joint motor?', default: false },
            maxMotorForce: { type: 'Float', description: 'The maxium force can be applied to rigidbody to rearch the target motor speed.', default: 1000 },
            motorSpeed: { type: 'Float', description: 'The expected motor speed.', default: 1000 },
            enableLimit: { type: 'Boolean', description: 'Enable joint distance limit?', default: false },
            lowerLimit: { type: 'Float', description: 'The lower joint limit.', default: 0 },
            upperLimit: { type: 'Float', description: 'The lower joint limit.', default: 0 },
            anchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the attached rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            connectedAnchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the connected rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            collideConnected: { type: 'Boolean', description: 'whether collision is turned on between two rigid bodies connected by a joint.', default: false },
            connectedBody: { type: 'cc.RigidBody2D', description: 'The jointed rigid body, null means link to a static rigid body at the world origin.', default: null },
        },
    },
    'cc.SphereCollider': {
        description: 'SphereCollider component (extends Collider)',
        properties: {
            radius: { type: 'Float', description: 'Gets or sets the radius of the sphere.', default: 0.5 },
            sharedMaterial: { type: 'cc.PhysicsMaterial', description: 'Gets or sets the physical material for this collider.', default: null },
            material: { type: 'cc.PhysicsMaterial', description: 'Gets or sets the physics material for this collider, which in Shared state will generate a new instance.' },
            isTrigger: { type: 'Boolean', description: 'Gets or sets the collider is trigger, this will be always trigger if using builtin.', default: false },
            center: { type: 'cc.Vec3', description: 'Gets or sets the center of the collider, in local space.', default: { "x": 0, "y": 0, "z": 0 } },
        },
    },
    'cc.SphereLight': {
        description: 'SphereLight component (extends Light)',
        properties: {
            luminousFlux: { type: 'Float', description: 'Luminous flux of the light.', default: 1700 },
            luminance: { type: 'Float', description: 'Luminance of the light.', default: 1913.8445799108247 },
            term: { type: 'Float', description: 'The photometric term currently being used.', default: 0 },
            size: { type: 'Float', description: 'Size of the light.', default: 0.15 },
            range: { type: 'Float', description: 'Range of the light.', default: 1 },
            color: { type: 'cc.Color', description: 'The color of the light.', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
            useColorTemperature: { type: 'Boolean', description: 'Whether to enable light color temperature.', default: false },
            colorTemperature: { type: 'Float', description: 'The light color temperature.', default: 6550 },
            visibility: { type: 'Float', description: 'Visibility mask of the light, declaring a set of node layers that will be visible to this light.', default: -325058561 },
        },
    },
    'cc.SpotLight': {
        description: 'SpotLight component (extends Light)',
        properties: {
            luminousFlux: { type: 'Float', description: 'Luminous flux of the light.', default: 1700 },
            luminance: { type: 'Float', description: 'Luminance of the light.', default: 1913.8445799108247 },
            term: { type: 'Float', description: 'The photometric term currently being used.', default: 0 },
            size: { type: 'Float', description: 'Size of the light.', default: 0.15 },
            range: { type: 'Float', description: 'Range of the light.', default: 1 },
            spotAngle: { type: 'Float', description: 'The spot light cone angle.', default: 60 },
            angleAttenuationStrength: { type: 'Float', description: 'The angle attenuation strength of the spot light. The larger the value, the softer the edge, and the smaller the value, the harder the edge.', default: 0 },
            shadowEnabled: { type: 'Boolean', description: 'Whether activate shadow', default: false },
            shadowPcf: { type: 'Float', description: 'The pcf level of the shadow generation.', default: 0 },
            shadowBias: { type: 'Float', description: 'The depth offset of shadow to avoid moire pattern artifacts', default: 0.00001 },
            shadowNormalBias: { type: 'Float', description: 'The normal bias of the shadow map.', default: 0 },
            color: { type: 'cc.Color', description: 'The color of the light.', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
            useColorTemperature: { type: 'Boolean', description: 'Whether to enable light color temperature.', default: false },
            colorTemperature: { type: 'Float', description: 'The light color temperature.', default: 6550 },
            visibility: { type: 'Float', description: 'Visibility mask of the light, declaring a set of node layers that will be visible to this light.', default: -325058561 },
        },
    },
    'cc.SpringJoint2D': {
        description: 'SpringJoint2D component (extends Joint2D)',
        properties: {
            frequency: { type: 'Float', description: 'The spring frequency.', default: 5 },
            dampingRatio: { type: 'Float', description: 'The damping ratio.', default: 0.7 },
            distance: { type: 'Float', description: 'The distance separating the two ends of the joint.', default: 734.3023900274328 },
            autoCalcDistance: { type: 'Boolean', description: 'Auto calculate the distance between the connected two rigid bodies.', default: true },
            anchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the attached rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            connectedAnchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the connected rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            collideConnected: { type: 'Boolean', description: 'whether collision is turned on between two rigid bodies connected by a joint.', default: false },
            connectedBody: { type: 'cc.RigidBody2D', description: 'The jointed rigid body, null means link to a static rigid body at the world origin.', default: null },
        },
    },
    'cc.Sprite': {
        description: 'Sprite component (extends UIRenderer)',
        properties: {
            spriteAtlas: { type: 'cc.SpriteAtlas', description: 'The sprite atlas where the sprite is.', default: null },
            spriteFrame: { type: 'cc.SpriteFrame', description: 'The sprite frame of the sprite.', default: null },
            type: { type: 'Enum', description: 'The sprite render type.', default: 0 },
            fillType: { type: 'Enum', description: 'The fill type, This will only have any effect if the "type" is set to “Sprite.Type.FILLED”.', default: 0 },
            fillCenter: { type: 'cc.Vec2', description: 'The fill Center, This will only have any effect if the "type" is set to “Sprite.Type.FILLED”.', default: { "x": 0, "y": 0 } },
            fillStart: { type: 'Float', description: 'The fill Start, This will only have any effect if the "type" is set to “Sprite.Type.FILLED”.', default: 0 },
            fillRange: { type: 'Float', description: 'The fill Range, This will only have any effect if the "type" is set to “Sprite.Type.FILLED”.', default: 0 },
            trim: { type: 'Boolean', description: 'specify the frame is trimmed or not.', default: true },
            grayscale: { type: 'Boolean', description: 'Grayscale mode.', default: false },
            sizeMode: { type: 'Enum', description: 'Specify the size tracing mode.', default: 1 },
        },
    },
    'cc.Terrain': {
        description: 'Terrain component (extends Component)',
        properties: {
            effectAsset: { type: 'cc.EffectAsset', description: 'Terrain effect asset', default: null },
            receiveShadow: { type: 'Boolean', description: 'Receive shadow', default: false },
            useNormalMap: { type: 'Boolean', description: 'Use normal map', default: false },
            usePBR: { type: 'Boolean', description: 'Use pbr material', default: false },
            lodEnable: { type: 'Boolean', description: 'Enable lod', default: false },
            LodBias: { type: 'Float', description: 'Lod bias', default: 0 },
        },
    },
    'cc.TiledLayer': {
        description: 'TiledLayer component (extends UIRenderer)',
        properties: {
            count: { type: 'Float', description: 'count' },
            x: { type: 'Float', description: 'x' },
            y: { type: 'Float', description: 'y' },
            width: { type: 'Float', description: 'width' },
            height: { type: 'Float', description: 'height' },
            row: { type: 'Float', description: 'row' },
            col: { type: 'Float', description: 'col' },
            tiles: { type: 'Enum', description: 'tiles' },
            minCol: { type: 'Float', description: 'minCol' },
            maxCol: { type: 'Float', description: 'maxCol' },
            left: { type: 'Float', description: 'left' },
            bottom: { type: 'Float', description: 'bottom' },
            index: { type: 'Float', description: 'index' },
            texGrids: { type: 'Enum', description: 'texGrids' },
            colorChanged: { type: 'Boolean', description: 'colorChanged' },
            renderOrder: { type: 'Enum', description: 'renderOrder' },
            enableCulling: { type: 'Boolean', description: 'enable or disable culling' },
        },
    },
    'cc.TiledMap': {
        description: 'TiledMap component (extends Component)',
        properties: {
            tmxAsset: { type: 'Enum', description: 'The TiledMap Asset.', default: null },
            enableCulling: { type: 'Boolean', description: 'enableCulling', default: true },
        },
    },
    'cc.Toggle': {
        description: 'Toggle component (extends Button)',
        properties: {
            isChecked: { type: 'Boolean', description: 'When this value is true, the check mark component will be enabled, otherwise the check mark component will be disabled.', default: true },
            checkMark: { type: 'cc.Sprite', description: 'The image used for the checkmark.', default: null },
            checkEvents: { type: 'cc.Component.EventHandler[]', description: 'If Toggle is clicked, it will trigger event\'s handler.', default: [] },
            target: { type: 'cc.Node', description: 'Transition target.<br/> When Button state changed: - Button.Transition.NONE   // Button will do nothing - Button.Transition.COLOR  // Button will change target\'s color - Button.Transition.SPRITE // Bu...', default: null },
            interactable: { type: 'Boolean', description: 'Whether the Button is disabled. If true, the Button will trigger event and do transition.', default: true },
            transition: { type: 'Enum', description: 'Transition type.', default: 0 },
            normalColor: { type: 'cc.Color', description: 'Normal state color.', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
            pressedColor: { type: 'cc.Color', description: 'Pressed state color.', default: { "r": 255, "g": 255, "b": 255, "a": 255 } },
            hoverColor: { type: 'cc.Color', description: 'Hover state color.', default: { "r": 211, "g": 211, "b": 211, "a": 255 } },
            disabledColor: { type: 'cc.Color', description: 'Disabled state color.', default: { "r": 124, "g": 124, "b": 124, "a": 255 } },
            duration: { type: 'Float', description: 'Color and Scale transition duration.', default: 0.1 },
            zoomScale: { type: 'Float', description: 'When user press the button, the button will zoom to a scale. The final scale of the button equals (button original scale * zoomScale) NOTE: Setting zoomScale less than 1 is not adviced, which could fi...', default: 1.2 },
            normalSprite: { type: 'cc.SpriteFrame', description: 'Normal state sprite.', default: null },
            pressedSprite: { type: 'cc.SpriteFrame', description: 'Pressed state sprite.', default: null },
            hoverSprite: { type: 'cc.SpriteFrame', description: 'Hover state sprite.', default: null },
            disabledSprite: { type: 'cc.SpriteFrame', description: 'Disabled state sprite.', default: null },
            clickEvents: { type: 'cc.Component.EventHandler[]', description: 'If Button is clicked, it will trigger event\'s handler.', default: [] },
        },
    },
    'cc.ToggleContainer': {
        description: 'ToggleContainer component (extends Component)',
        properties: {
            allowSwitchOff: { type: 'Boolean', description: 'If this setting is true, a toggle could be switched off and on when pressed. If it is false, it will make sure there is always only one toggle could be switched on and the already switched on toggle c...', default: false },
            checkEvents: { type: 'cc.Component.EventHandler[]', description: 'If Toggle is clicked, it will trigger event\'s handler.', default: [] },
        },
    },
    'cc.UIOpacity': {
        description: 'UIOpacity component (extends Component)',
        properties: {
            opacity: { type: 'Float', description: 'The transparency value of the impact.', default: 255 },
        },
    },
    'cc.UITransform': {
        description: 'UITransform component (extends Component)',
        properties: {
            contentSize: { type: 'cc.Size', description: 'Size of the UI node.', default: { "width": 100, "height": 100 } },
            width: { type: 'Float', description: 'component width.' },
            height: { type: 'Float', description: 'component height.' },
            anchorPoint: { type: 'cc.Vec2', description: 'Anchor point of the UI node.', default: { "x": 0.5, "y": 0.5 } },
            anchorX: { type: 'Float', description: 'The x-axis anchor of the node.' },
            anchorY: { type: 'Float', description: 'The y-axis anchor of the node.' },
        },
    },
    'cc.VideoPlayer': {
        description: 'VideoPlayer component (extends Component)',
        properties: {
            resourceType: { type: 'Float', description: 'The resource type of video player, REMOTE for remote url and LOCAL for local file path.', default: 1 },
            remoteURL: { type: 'String', description: 'The remote URL of video.', default: "" },
            clip: { type: 'cc.VideoClip', description: 'The local video clip.', default: null },
            playOnAwake: { type: 'Boolean', description: 'Whether the video start playing automatically after loaded.', default: true },
            playbackRate: { type: 'Float', description: 'The Video playback rate. The value range is from [0.0 ~ 10.0].', default: 1 },
            volume: { type: 'Float', description: 'The volume of the video. The value range is from [0.0 ~ 1.0].', default: 1 },
            mute: { type: 'Boolean', description: 'Mutes the VideoPlayer. When the volume is set to 0, the volume is muted, and unmuted is to restore the original volume.', default: false },
            loop: { type: 'Boolean', description: 'Whether the video should play again when it ends.', default: false },
            keepAspectRatio: { type: 'Boolean', description: 'Whether to keep the original aspect ratio of the video.', default: true },
            fullScreenOnAwake: { type: 'Boolean', description: 'Whether to play the video in full screen.', default: false },
            stayOnBottom: { type: 'Boolean', description: 'Always at the bottom of the game view. This property relies on the translucency feature of Canvas, please enable ENABLE_TRANSPARENT_CANVAS in project preferences. Note: It\'s only available on the Web ...', default: false },
            videoPlayerEvent: { type: 'cc.Component.EventHandler[]', description: 'The video player\'s callback, it will be triggered in certain situations, such as playing, paused, stopped and completed.', default: [] },
            currentTime: { type: 'Float', description: 'Gets the time progress of the current video playback.' },
        },
    },
    'cc.WebView': {
        description: 'WebView component (extends Component)',
        properties: {
            url: { type: 'String', description: 'A given URL to be loaded by the WebView, it should have a http or https prefix.', default: "https://cocos.com" },
            webviewEvents: { type: 'cc.Component.EventHandler[]', description: 'The webview\'s event callback, it will be triggered after the loading is completed or when the loading error occurs.', default: [] },
        },
    },
    'cc.WheelJoint2D': {
        description: 'WheelJoint2D component (extends Joint2D)',
        properties: {
            angle: { type: 'Float', description: 'Wheel susspension direction.', default: 90 },
            enableMotor: { type: 'Boolean', description: 'Enable joint motor?', default: false },
            maxMotorTorque: { type: 'Float', description: 'The maxium torque can be applied to rigidbody to rearch the target motor speed.', default: 1000 },
            motorSpeed: { type: 'Float', description: 'The expected motor speed.', default: 0 },
            frequency: { type: 'Float', description: 'The spring frequency.', default: 5 },
            dampingRatio: { type: 'Float', description: 'The damping ratio.', default: 0.7 },
            anchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the attached rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            connectedAnchor: { type: 'cc.Vec2', description: 'The position of Joint2D in the connected rigid body\'s local space.', default: { "x": 0, "y": 0 } },
            collideConnected: { type: 'Boolean', description: 'whether collision is turned on between two rigid bodies connected by a joint.', default: false },
            connectedBody: { type: 'cc.RigidBody2D', description: 'The jointed rigid body, null means link to a static rigid body at the world origin.', default: null },
        },
    },
    'cc.Widget': {
        description: 'Widget component (extends Component)',
        properties: {
            target: { type: 'cc.Node', description: 'Specifies an alignment target that can only be one of the parent nodes of the current node. The default value is null, and when null, indicates the current parent.', default: null },
            isAlignTop: { type: 'Boolean', description: 'Whether to align to the top.', default: false },
            isAlignBottom: { type: 'Boolean', description: 'Whether to align to the bottom.', default: false },
            isAlignLeft: { type: 'Boolean', description: 'Whether to align to the left.', default: false },
            isAlignRight: { type: 'Boolean', description: 'Whether to align to the right.', default: false },
            isAlignVerticalCenter: { type: 'Boolean', description: 'Whether to align vertically.', default: false },
            isAlignHorizontalCenter: { type: 'Boolean', description: 'Whether to align horizontally.', default: false },
            top: { type: 'Float', description: 'The margins between the top of this node and the top of parent node, the value can be negative, Only available in \'isAlignTop\' open.', default: 0 },
            editorTop: { type: 'Float', description: 'editorTop', default: 0 },
            bottom: { type: 'Float', description: 'The margins between the bottom of this node and the bottom of parent node, the value can be negative, Only available in \'isAlignBottom\' open.', default: 0 },
            editorBottom: { type: 'Float', description: 'editorBottom', default: 0 },
            left: { type: 'Float', description: 'The margins between the left of this node and the left of parent node, the value can be negative, Only available in \'isAlignLeft\' open.', default: 0 },
            editorLeft: { type: 'Float', description: 'editorLeft', default: 0 },
            right: { type: 'Float', description: 'The margins between the right of this node and the right of parent node, the value can be negative, Only available in \'isAlignRight\' open.', default: 0 },
            editorRight: { type: 'Float', description: 'editorRight', default: 0 },
            horizontalCenter: { type: 'Float', description: 'Horizontally aligns the midpoint offset value, the value can be negative, Only available in \'isAlignHorizontalCenter\' open.', default: 0 },
            editorHorizontalCenter: { type: 'Float', description: 'editorHorizontalCenter', default: 0 },
            verticalCenter: { type: 'Float', description: 'Vertically aligns the midpoint offset value, the value can be negative, Only available in \'isAlignVerticalCenter\' open.', default: 0 },
            editorVerticalCenter: { type: 'Float', description: 'editorVerticalCenter', default: 0 },
            isAbsoluteTop: { type: 'Boolean', description: 'If true, top is pixel margin, otherwise is percentage (0 - 1) margin relative to the parent\'s height.', default: true },
            isAbsoluteBottom: { type: 'Boolean', description: 'If true, bottom is pixel margin, otherwise is percentage (0 - 1) margin relative to the parent\'s height.', default: true },
            isAbsoluteLeft: { type: 'Boolean', description: 'If true, left is pixel margin, otherwise is percentage (0 - 1) margin relative to the parent\'s width.', default: true },
            isAbsoluteRight: { type: 'Boolean', description: 'If true, right is pixel margin, otherwise is percentage (0 - 1) margin relative to the parent\'s width.', default: true },
            isAbsoluteHorizontalCenter: { type: 'Boolean', description: 'If true, horizontalCenter is pixel margin, otherwise is percentage (0 - 1) margin.', default: true },
            isAbsoluteVerticalCenter: { type: 'Boolean', description: 'If true, verticalCenter is pixel margin, otherwise is percentage (0 - 1) margin.', default: true },
            alignMode: { type: 'Enum', description: 'Specifies the alignment mode of the Widget, which determines when the widget should refresh.', default: 2 },
            alignFlags: { type: 'Float', description: 'Align flags.', default: 0 },
        },
    },
    'dragonBones.ArmatureDisplay': {
        description: 'dragonBones.ArmatureDisplay component (extends UIRenderer)',
        properties: {
            dragonAsset: { type: 'cc.DragonBonesAsset', description: 'The DragonBones data contains the armatures information (bind pose bones, slots, draw order, attachments, skins, etc) and animations but does not hold any state.<br/> Multiple ArmatureDisplay can shar...', default: null },
            dragonAtlasAsset: { type: 'cc.DragonBonesAtlasAsset', description: 'The atlas asset for the DragonBones.', default: null },
            armatureName: { type: 'String', description: 'The name of current armature.', default: "" },
            animationName: { type: 'String', description: 'The name of current playing animation.', default: "" },
            timeScale: { type: 'Float', description: 'The time scale of this armature.', default: 1 },
            playTimes: { type: 'Float', description: 'The play times of the default animation.      -1 means using the value of config file;      0 means repeat for ever      >0 means repeat times', default: -1 },
            premultipliedAlpha: { type: 'Boolean', description: 'Indicates whether to enable premultiplied alpha. You should disable this option when image\'s transparent area appears to have opaque pixels, or enable this option when image\'s half transparent area ap...', default: false },
            debugBones: { type: 'Boolean', description: 'Indicates whether open debug bones.', default: false },
            enableBatch: { type: 'Boolean', description: 'Enabled batch model. If rendering a large number of identical textures and simple skeleton animations, enabling batching can reduce the number of drawcalls and improve rendering efficiency, otherwise ...', default: false },
            sockets: { type: 'Object', description: 'The bone sockets this animation component maintains.<br> Sockets have to be registered here before attaching custom nodes to animated bones.', default: [] },
            attachUtil: { type: 'Enum', description: 'The tool for mounting functionality.' },
            customMaterial: { type: 'cc.Material', description: 'Custom material.', default: null },
        },
    },
    'sp.Skeleton': {
        description: 'sp.Skeleton component (extends Asset)',
        properties: {
            joints: { type: 'String[]', description: 'The path of all bones, the length always equals the length of [[bindposes]]' },
            bindposes: { type: 'Object', description: 'The bind poses matrix of all bones, the length always equals the length of [[joints]]' },
        },
    },
};
const UI_DESIGN_RULES = {
    coordinate_system: 'Canvas anchor=(0.5,0.5), so children use CENTER-ORIGIN: (0,0)=screen center. Visible: x∈[-designWidth/2, designWidth/2], y∈[-designHeight/2, designHeight/2]. Example 1280x720: center=(0,0), visible=(-640,-360)~(640,360). Direct Canvas children should default to position(0,0).',
    bounding_box: 'Node at (px,py) with size(w,h) and anchor(ax,ay): left=px-w*ax, right=px+w*(1-ax), bottom=py-h*ay, top=py+h*(1-ay). Default anchor=(0.5,0.5). All edges must be within [-designWidth/2, designWidth/2] x [-designHeight/2, designHeight/2].',
    positioning_tips: 'Center: position=(0,0). Full-screen background: size=designResolution, position=(0,0). Top-right corner: position=(designWidth/2, designHeight/2). Prefer Widget component for responsive positioning over absolute coordinates.',
    touch_targets: 'Minimum touch target: 44x44 points (88x88 pixels @2x). Recommended: 48x48.',
    font_sizes: 'Title: 32-40, Body: 24-28, Caption: 18-22, Button: 24-32',
    spacing: 'Standard spacing: 8, 16, 24, 32, 48. Use multiples of 8.',
    colors: 'Use contrast ratio >= 4.5:1 for text. Dark text on light bg or vice versa.',
    safe_area: 'Account for notch/rounded corners: 44pt top, 34pt bottom on iPhone.',
    button_sizes: 'Small: 120x44, Medium: 200x60, Large: 300x80. Min width = text width + 48.',
    margins: 'Screen edge: 16-24px. Between elements: 8-16px. Section spacing: 24-48px.'
};
const LAYOUT_PATTERNS = {
    dialog: {
        description: 'Modal dialog / popup',
        structure: [
            'Canvas',
            '  DialogRoot (Widget: full, color overlay rgba(0,0,0,128))',
            '    Panel (UITransform: 600x400, centered)',
            '      Title (Label, top, fontSize:32)',
            '      CloseBtn (Button, top-right corner)',
            '      Content (Label/RichText, middle, scrollable if long)',
            '      ButtonGroup (Layout: horizontal, spacingX:24, bottom)',
            '        CancelBtn (Button)',
            '        ConfirmBtn (Button)'
        ],
        tips: 'Use BlockInputEvents on DialogRoot to prevent click-through. Add animation (scale 0→1) for open effect.'
    },
    scroll_list: {
        description: 'Vertical/horizontal scrollable list',
        structure: [
            'ScrollView (ScrollView, vertical:true)',
            '  view (Mask, Widget: full)',
            '    content (Layout: vertical, spacingY:8, resizeMode:CONTAINER)',
            '      Item1 (prefab instance)',
            '      Item2 ...'
        ],
        tips: 'Set content anchor to (0.5,1) for top-aligned vertical list. Use prefab for items. Add ScrollBar child for scroll indicator.'
    },
    tab_bar: {
        description: 'Tab navigation with content pages',
        structure: [
            'Root (Widget: full)',
            '  TabBar (Layout: horizontal, Widget: bottom, height:80)',
            '    Tab1 (Toggle + Sprite + Label)',
            '    Tab2 (Toggle + Sprite + Label)',
            '    Tab3 ...',
            '  ContentArea (Widget: top+left+right, bottom=80)',
            '    Page1 (Widget: full, active:true)',
            '    Page2 (Widget: full, active:false)',
            '    Page3 ...'
        ],
        tips: 'Use ToggleContainer on TabBar for radio behavior. Switch pages by toggling active state in Toggle callback.'
    },
    hud: {
        description: 'In-game HUD overlay',
        structure: [
            'HUD (Widget: full)',
            '  TopBar (Widget: top+left+right, height:80)',
            '    Avatar (Sprite+Mask, left)',
            '    HPBar (ProgressBar, left)',
            '    CoinIcon+CoinLabel (right)',
            '    SettingsBtn (Button, top-right)',
            '  BottomBar (Widget: bottom+left+right, height:120)',
            '    SkillButtons (Layout: horizontal, spacingX:16)',
            '    JoystickArea (left, touch input zone)'
        ],
        tips: 'Use SafeArea as parent to avoid notch overlap. Keep HUD render order above game scene via priority.'
    },
    character_setup: {
        description: 'Character name and appearance',
        structure: [
            'Canvas',
            '  Background (Sprite, Widget: full)',
            '  AvatarPreview (Sprite, top-center, y=200)',
            '  FormPanel (centered)',
            '    NameInput (EditBox, inputMode:SINGLE_LINE)',
            '    StyleSelector (Layout: horizontal)',
            '      PrevBtn, StyleLabel, NextBtn',
            '    StartBtn (Button, Label:"开始游戏")'
        ],
        tips: 'Set the EditBox returnType to DONE. Allow space for the mobile keyboard.'
    },
    settings: {
        description: 'Settings / options panel',
        structure: [
            'SettingsPanel (centered, 500x600)',
            '  Title (Label: "设置")',
            '  CloseBtn (top-right)',
            '  ScrollView (Widget: stretch below title)',
            '    content (Layout: vertical, spacingY:12)',
            '      SoundRow (Label:"音效" + Slider)',
            '      MusicRow (Label:"音乐" + Slider)',
            '      VibrateRow (Label:"震动" + Toggle)',
            '      LanguageRow (Label:"语言" + Button/Dropdown)',
            '      SubtitlesRow (Label:"字幕" + Toggle)',
            '  ResetBtn (bottom)'
        ],
        tips: 'Each row: Layout horizontal, children vertically centered. Use PlayerPrefs/localStorage to persist settings.'
    },
    grid_inventory: {
        description: 'Grid-based inventory / backpack',
        structure: [
            'InventoryPanel (centered, 600x500)',
            '  Title (Label: "背包")',
            '  CloseBtn (top-right)',
            '  TabBar (Layout: horizontal, top — 武器/防具/道具)',
            '  ScrollView (Widget: stretch)',
            '    content (Layout: GRID, constraint:FIXED_COL, constraintNum:4, spacingX:8, spacingY:8)',
            '      Slot1 (Prefab: bg Sprite + icon Sprite + count Label)',
            '      Slot2 ...',
            '  DetailPanel (right side or bottom, shows selected item info)'
        ],
        tips: 'Use GRID layout with FIXED_COL. Slot prefab size = (contentWidth - padding - spacing*(cols-1)) / cols. Highlight selected slot with outline/color.'
    },
    leaderboard: {
        description: 'Ranking / leaderboard',
        structure: [
            'LeaderboardPanel (centered, 500x600)',
            '  Title (Label: "排行榜")',
            '  TabBar (日榜/周榜/总榜)',
            '  MyRank (Widget: top, fixed — shows player rank)',
            '  ScrollView (Widget: stretch below MyRank)',
            '    content (Layout: vertical, spacingY:4)',
            '      RankItem (Prefab: rankNum + avatar + name + score)',
            '      ...',
            '  CloseBtn (top-right)'
        ],
        tips: 'Top 3 use special styling (gold/silver/bronze). RankItem prefab: Layout horizontal, fixed height 60-80.'
    },
    loading: {
        description: 'Loading / splash screen',
        structure: [
            'Canvas',
            '  Background (Sprite, Widget: full)',
            '  Logo (Sprite, center-top)',
            '  ProgressBar (ProgressBar, center, width:400)',
            '  ProgressLabel (Label: "Loading... 0%", below bar)',
            '  TipsLabel (Label, bottom, random tips text)'
        ],
        tips: 'Update ProgressBar.progress in asset loading callback. Use cc.assetManager.loadBundle or cc.resources.preloadDir.'
    },
    toast: {
        description: 'Toast / floating notification',
        structure: [
            'ToastNode (centered, above other UI via priority)',
            '  Background (Sprite, 9-sliced, dark semi-transparent)',
            '  Message (Label, white, fontSize:24, centered)'
        ],
        tips: 'Auto-size background to text via Layout(HORIZONTAL) + padding. Animate: fadeIn → wait 2s → fadeOut → destroy. Use singleton manager to queue multiple toasts.'
    },
    shop: {
        description: 'In-game shop / store page',
        structure: [
            'ShopPanel (Widget: full or centered)',
            '  TopBar (coins/gems display, close button)',
            '  TabBar (推荐/钻石/金币/限时)',
            '  ScrollView (Widget: stretch)',
            '    content (Layout: GRID or vertical)',
            '      ShopItem (Prefab: icon + name + price + buyBtn)',
            '      ...',
            '  BannerArea (top, PageView for promotions)'
        ],
        tips: 'ShopItem buyBtn should show price with currency icon. Disable buyBtn if insufficient currency. Use different item sizes for featured items.'
    },
    level_select: {
        description: 'Level / chapter selection page',
        structure: [
            'LevelSelectPage (Widget: full)',
            '  Background (Sprite, Widget: full)',
            '  Title (Label: "选择关卡")',
            '  BackBtn (top-left)',
            '  PageView (Widget: stretch, horizontal)',
            '    Page1 (Layout: GRID, constraintNum:3)',
            '      LevelBtn1 (Button + Label:"1" + stars Sprite)',
            '      LevelBtn2 (locked state: dark overlay + lock icon)',
            '      ...',
            '    Page2 ...',
            '  PageIndicator (dots, bottom)'
        ],
        tips: 'Each level button shows 0-3 stars. Locked levels: interactable=false, grayscale or dark overlay. Use PageView with PageViewIndicator.'
    }
};
const NODE_STRUCTURES = {
    game_main: {
        description: 'Typical game main scene structure',
        structure: [
            'Scene',
            '  Canvas (Canvas, designResolution)',
            '    Background (Sprite, Widget: full, lowest priority)',
            '    GameLayer (game content)',
            '      Map/Level (tiledmap or sprite-based)',
            '      Player (Sprite + Animation + RigidBody2D)',
            '      Enemies (container for enemy instances)',
            '      Effects (particle effects, damage numbers)',
            '    UILayer (above game, Widget: full)',
            '      HUD (scores, HP, controls)',
            '      PauseBtn (top-right)',
            '    PopupLayer (dialogs, highest priority)',
            '  Camera (Camera, ortho for 2D)',
            '  AudioManager (AudioSource × 2: BGM + SFX)'
        ],
        tips: 'Separate game/UI/popup layers for z-order control. Use different Canvas cameras or sortingOrder.'
    },
    main_menu: {
        description: 'Game main menu / home screen',
        structure: [
            'Canvas',
            '  Background (Sprite/Animation, Widget: full)',
            '  Logo (Sprite, top-center)',
            '  MenuButtons (Layout: vertical, center, spacingY:20)',
            '    StartBtn (Button: "开始游戏")',
            '    ContinueBtn (Button: "继续游戏")',
            '    SettingsBtn (Button: "设置")',
            '  BottomBar (Widget: bottom)',
            '    VersionLabel (Label, left)',
            '    SocialLinks (Layout: horizontal, right)',
            '  AudioManager (AudioSource: menu BGM)'
        ]
    },
    battle_scene: {
        description: '2D side-scroll / top-down battle scene',
        structure: [
            'Scene',
            '  Canvas',
            '    BattleField (scrollable game area)',
            '      TileMap (TiledMap) or Background layers (parallax)',
            '      EntityContainer',
            '        Player (Sprite + Animation + RigidBody2D + BoxCollider2D)',
            '        EnemyPool (object pool for enemies)',
            '        BulletPool (object pool for projectiles)',
            '      EffectLayer (particles, hit effects)',
            '    BattleHUD (Widget: full)',
            '      HPBar (ProgressBar, top-left)',
            '      BossHP (ProgressBar, top-center, hidden by default)',
            '      SkillBar (Layout: horizontal, bottom)',
            '      Joystick (bottom-left, touch control)',
            '      DamageNumbers (floating labels)',
            '    PauseMenu (inactive by default)'
        ],
        tips: 'Use object pooling (cc.NodePool) for bullets/enemies. Separate physics world from UI layer.'
    },
    puzzle_game: {
        description: 'Puzzle / match-3 / card game board',
        structure: [
            'Canvas',
            '  Background (Widget: full)',
            '  BoardContainer (centered)',
            '    Board (Layout: GRID or manual positioning)',
            '      Cell_0_0, Cell_0_1, ... (Sprite + Button/Touch)',
            '  ScorePanel (Widget: top)',
            '    ScoreLabel, MovesLabel, TimerLabel',
            '  BoosterBar (Widget: bottom)',
            '    Booster1, Booster2, ... (Button + count Label)',
            '  ResultPopup (inactive, shown on win/lose)'
        ],
        tips: 'Board cell size = boardWidth / cols. Use cc.tween for swap/match/drop animations. Keep board data in a 2D array model.'
    },
    rpg_town: {
        description: 'RPG town / exploration scene with NPCs',
        structure: [
            'Scene',
            '  TileMap (TiledMap, multiple layers: ground/building/collision)',
            '  EntityLayer',
            '    Player (Sprite + Animation + RigidBody2D)',
            '    NPCs (Sprite + Animation + dialogue trigger collider)',
            '    Items (collectible objects)',
            '  Camera (following player)',
            '  Canvas (UI overlay)',
            '    MiniMap (top-right)',
            '    InteractHint (Label: "按E交互", near player, hidden)',
            '    DialogueBox (bottom, hidden by default)',
            '      SpeakerName (Label)',
            '      DialogueText (RichText, typewriter effect)',
            '      Choices (Layout: vertical, for branching dialogue)'
        ]
    },
    card_game: {
        description: 'Card game hand / table layout',
        structure: [
            'Canvas',
            '  TableArea (center, opponent + player zones)',
            '    OpponentZone (cards face-down, top)',
            '    PlayField (center, played cards)',
            '    PlayerZone (bottom)',
            '      HandCards (Layout: horizontal, fan spread)',
            '        Card1, Card2, ... (Prefab: front+back Sprite, stats)',
            '  InfoPanel (left side: deck count, discard, turn indicator)',
            '  EndTurnBtn (bottom-right)',
            '  EnergyDisplay (bottom-left, current/max)'
        ],
        tips: 'Fan cards using rotation offset. Drag card to play zone. Use cc.tween for draw/play/discard animations.'
    }
};
const ANIMATION_PATTERNS = {
    fade_in: {
        description: 'Fade in effect',
        method: 'cc.tween',
        code: "cc.tween(node).set({opacity:0}).to(0.3, {opacity:255}).start()",
        requires: 'UIOpacity component on node',
        use_case: 'Dialog open, scene transition, element appear'
    },
    fade_out: {
        description: 'Fade out effect',
        method: 'cc.tween',
        code: "cc.tween(node).to(0.3, {opacity:0}).call(()=>node.destroy()).start()",
        requires: 'UIOpacity component',
        use_case: 'Dialog close, element disappear'
    },
    scale_bounce: {
        description: 'Scale bounce in (popup open)',
        method: 'cc.tween',
        code: "cc.tween(node).set({scale:cc.v3(0,0,1)}).to(0.3, {scale:cc.v3(1.1,1.1,1)}).to(0.1, {scale:cc.v3(1,1,1)}).start()",
        use_case: 'Popup/dialog open, reward display'
    },
    scale_close: {
        description: 'Scale shrink out (popup close)',
        method: 'cc.tween',
        code: "cc.tween(node).to(0.2, {scale:cc.v3(0,0,1)}).call(()=>node.destroy()).start()",
        use_case: 'Popup close'
    },
    slide_in_bottom: {
        description: 'Slide in from bottom',
        method: 'cc.tween',
        code: "const y=node.position.y; cc.tween(node).set({position:cc.v3(node.position.x, y-500, 0)}).to(0.4, {position:cc.v3(node.position.x, y, 0)}, {easing:'backOut'}).start()",
        use_case: 'Bottom sheet, action panel'
    },
    slide_in_right: {
        description: 'Slide in from right',
        method: 'cc.tween',
        code: "const x=node.position.x; cc.tween(node).set({position:cc.v3(x+600, node.position.y, 0)}).to(0.3, {position:cc.v3(x, node.position.y, 0)}, {easing:'cubicOut'}).start()",
        use_case: 'Side panel, drawer menu'
    },
    shake: {
        description: 'Shake / vibration effect',
        method: 'cc.tween',
        code: "const p=node.position; cc.tween(node).to(0.05,{position:cc.v3(p.x+5,p.y,0)}).to(0.05,{position:cc.v3(p.x-5,p.y,0)}).to(0.05,{position:cc.v3(p.x+3,p.y,0)}).to(0.05,{position:cc.v3(p.x,p.y,0)}).start()",
        use_case: 'Hit effect, error feedback, damage taken'
    },
    pulse: {
        description: 'Continuous pulse / breathing effect',
        method: 'cc.tween',
        code: "cc.tween(node).to(0.8, {scale:cc.v3(1.1,1.1,1)}).to(0.8, {scale:cc.v3(1,1,1)}).union().repeatForever().start()",
        use_case: 'Highlight button, collectible item, attention grab'
    },
    float: {
        description: 'Floating up-down loop',
        method: 'cc.tween',
        code: "const y=node.position.y; cc.tween(node).to(1, {position:cc.v3(node.position.x, y+10, 0)}).to(1, {position:cc.v3(node.position.x, y-10, 0)}).union().repeatForever().start()",
        use_case: 'Floating icon, hint arrow, idle character'
    },
    typewriter: {
        description: 'Typewriter text reveal',
        method: 'script',
        code: "async typewriter(label: cc.Label, text: string, interval=0.05) { label.string=''; for(let i=0;i<text.length;i++){ label.string+=text[i]; await new Promise(r=>setTimeout(r, interval*1000)); } }",
        use_case: 'Dialogue text, story narration'
    },
    number_roll: {
        description: 'Number counting up/down animation',
        method: 'cc.tween',
        code: "const obj={v:fromValue}; cc.tween(obj).to(0.5, {v:toValue}).call(()=>label.string=Math.floor(obj.v).toString()).start() // use update in real impl",
        use_case: 'Score change, coin gain, damage number'
    },
    flip_card: {
        description: 'Card flip 3D effect (Y rotation)',
        method: 'cc.tween',
        code: "cc.tween(node).to(0.15, {scale:cc.v3(0,1,1)}).call(()=>{/* swap front/back sprite */}).to(0.15, {scale:cc.v3(1,1,1)}).start()",
        use_case: 'Card reveal, card flip game'
    },
    combo_sequence: {
        description: 'Chained animation sequence for multiple nodes',
        method: 'cc.tween',
        code: "items.forEach((node,i) => { cc.tween(node).delay(i*0.1).set({opacity:0,scale:cc.v3(0.5,0.5,1)}).to(0.3, {opacity:255, scale:cc.v3(1,1,1)}).start(); })",
        use_case: 'List items stagger in, reward items cascade, menu buttons sequence'
    }
};
const BEST_PRACTICES = {
    performance: {
        description: 'Performance optimization tips',
        rules: [
            'Reduce draw calls: use auto-atlas (SpriteAtlas) to batch sprites into single draw call',
            'Object pooling: use cc.NodePool for frequently created/destroyed objects (bullets, enemies, effects)',
            'Avoid getComponent in update(): cache component references in onLoad/start',
            'Use static batching: enable "Static" flag on non-moving UI elements',
            'Reduce node count: inactive nodes still cost traversal — use node pooling or destroy',
            'Label cache mode: use BITMAP for static text, CHAR for frequently changing text with shared font',
            'Particle limit: keep totalParticles under 200 for mobile, use simpler effects',
            'Spine/DragonBones: enable "Cache Mode" for characters that play the same animation repeatedly'
        ]
    },
    multi_resolution: {
        description: 'Multi-resolution adaptation strategy',
        rules: [
            'Set Canvas designResolution to target resolution (e.g. 1280x720 or 1920x1080)',
            'fitHeight=true for landscape games (width clips), fitWidth=true for portrait',
            'Use Widget for all UI positioning — never hardcode absolute positions',
            'Use percentage mode (isAbsolute=false) for responsive layouts that scale with screen',
            'Background: use Widget full + slightly oversized sprite to cover all aspect ratios',
            'SafeArea: wrap main UI in SafeArea node for notch/rounded corner devices',
            'Test on: 16:9, 18:9, 19.5:9 (iPhone), 4:3 (iPad) aspect ratios',
            'For pixel art: use integer scaling to avoid sub-pixel blurring'
        ]
    },
    scene_management: {
        description: 'Scene loading and management',
        rules: [
            'Use cc.director.loadScene for full scene switch (unloads current)',
            'Use cc.director.preloadScene to preload next scene during gameplay',
            'For additive UI: use cc.resources.load to load prefab, then instantiate and addChild',
            'Keep a persistent root node (cc.game.addPersistRootNode) for audio/global managers',
            'Bundle-based loading: group assets by scene/feature into AssetBundles for on-demand loading',
            'Show loading screen during scene transitions to prevent white flash'
        ]
    },
    input_handling: {
        description: 'Touch and input best practices',
        rules: [
            'Use node.on(Node.EventType.TOUCH_START/MOVE/END) for touch events',
            'Use Button component for simple click — handles state transitions automatically',
            'Prevent click-through on popups: add BlockInputEvents component to overlay',
            'Minimum touch target: 44x44 points — use UITransform to enlarge hit area beyond visual',
            'Debounce rapid clicks: disable button for 0.5s after click to prevent double-submit',
            'For drag: track TOUCH_MOVE delta, use convertToNodeSpaceAR for local coordinates',
            'Multi-touch: each touch has a unique ID, track them separately for joystick+buttons'
        ]
    },
    memory_management: {
        description: 'Asset and memory management',
        rules: [
            'Release unused assets: cc.assetManager.releaseAsset() when leaving a scene',
            'Use AssetBundle.release() to release entire bundles',
            'Auto-release: set scene auto-release in Scene properties for automatic cleanup',
            'Dynamic textures: destroy dynamically created textures/render-textures when done',
            'Spine/DragonBones: release skeleton data assets when character types are no longer needed',
            'Monitor: use cc.assetManager.assets to check loaded asset count in debug builds',
            'Texture compression: use ASTC/ETC2 for mobile, WebP for web — set in Project Settings'
        ]
    },
    audio: {
        description: 'Audio implementation best practices',
        rules: [
            'Separate BGM and SFX AudioSource components — independent volume control',
            'BGM: loop=true, use one AudioSource, crossfade between tracks',
            'SFX: playOneShot() for short effects, allows overlapping playback',
            'Preload audio clips that need instant response (button click, hit)',
            'Mobile: audio only starts after first user interaction — queue BGM on first touch',
            'Format: use MP3 for BGM (compressed), OGG/WAV for SFX (low latency)',
            'Global audio manager: persist across scenes with cc.game.addPersistRootNode'
        ]
    },
    animation_tips: {
        description: 'Animation implementation tips',
        rules: [
            'Prefer cc.tween over Animation component for procedural/code-driven animations',
            'Use Animation component for complex timeline sequences created in editor',
            'Easing functions: backOut for bounce-in, cubicOut for smooth deceleration, elasticOut for spring',
            'Always stop tweens before starting new ones on same node: cc.Tween.stopAllByTarget(node)',
            'For UI transitions: 0.2-0.3s feels snappy, 0.5s+ feels sluggish',
            'Spine: set timeScale for speed, use setMix() for smooth transition between animations',
            'Batch animations: stagger child animations with delay(i * 0.05) for cascade effect'
        ]
    },
    ui_architecture: {
        description: 'UI system architecture patterns',
        rules: [
            'Layer hierarchy: Background → GameLayer → UILayer → PopupLayer → ToastLayer',
            'Use a UIManager singleton to manage popup stack (open/close/back)',
            'Prefab-based UI: each panel is a prefab, loaded on demand, destroyed on close',
            'Data binding: separate data model from view — update view when model changes',
            'Event-driven: use cc.EventTarget or custom EventBus for cross-panel communication',
            'Localization: never hardcode text in scene — use i18n keys, load from JSON/CSV',
            'Reusable components: extract common patterns (ItemSlot, ConfirmDialog) as prefab'
        ]
    }
};
const WIDGET_STRATEGY = {
    full_screen_bg: 'Widget: full (top+bottom+left+right = 0)',
    centered_popup: 'Widget: center (horizontalCenter=0, verticalCenter=0)',
    top_bar: 'Widget: top + stretch-h (isAlignTop + isAlignLeft + isAlignRight)',
    bottom_bar: 'Widget: bottom + stretch-h (isAlignBottom + isAlignLeft + isAlignRight)',
    safe_area: 'Add Widget to SafeArea node, use alignMode=ON_WINDOW_RESIZE',
    responsive: 'Use percentage mode (isAbsoluteXxx=false) for responsive layouts'
};
class KnowledgeHandler {
    getToolDefinition() {
        return {
            name: 'knowledge',
            description: 'Cocos Creator reference — component properties, UI rules, layout patterns, animation recipes, best practices, tool guides.\nUse topic:"tool_guide" with query:"tool.action" before calling unfamiliar tools.\nExample: {topic:"component_properties", query:"cc.Label"}, {topic:"animation_patterns", query:"scale_bounce"}',
            inputSchema: {
                type: 'object',
                properties: {
                    topic: {
                        type: 'string',
                        enum: ['component_properties', 'ui_design_rules', 'layout_patterns', 'widget_strategy', 'node_structure', 'animation_patterns', 'best_practices', 'tool_guide'],
                        description: 'Knowledge topic, e.g. "component_properties", "animation_patterns", "best_practices"'
                    },
                    query: { type: 'string', description: 'Query: "cc.Label" or "component.set_property"' }
                },
                required: ['topic']
            }
        };
    }
    async execute(args) {
        // Knowledge uses 'topic' instead of 'action', validate manually
        const validationError = (0, param_validator_1.validateArgs)(Object.assign({ action: args.topic }, args), 'knowledge', ACTION_PARAMS);
        if (validationError)
            return validationError;
        const { topic, query } = args;
        switch (topic) {
            case 'component_properties':
                return this.getComponentProperties(query);
            case 'ui_design_rules':
                return { success: true, data: UI_DESIGN_RULES, message: 'UI design guidelines for Cocos Creator' };
            case 'layout_patterns':
                return this.getKnowledgeEntry(LAYOUT_PATTERNS, 'layout pattern', query);
            case 'widget_strategy':
                return { success: true, data: WIDGET_STRATEGY, message: 'Widget alignment strategies' };
            case 'node_structure':
                return this.getKnowledgeEntry(NODE_STRUCTURES, 'node structure', query);
            case 'animation_patterns':
                return this.getKnowledgeEntry(ANIMATION_PATTERNS, 'animation pattern', query);
            case 'best_practices':
                return this.getKnowledgeEntry(BEST_PRACTICES, 'best practice', query);
            case 'tool_guide':
                return await this.getToolGuideResponse(query);
            default:
                return { success: false, error: `Unknown knowledge topic: ${topic}` };
        }
    }
    getComponentProperties(query) {
        if (!query) {
            // Return list of available components
            const components = Object.keys(COMPONENT_PROPERTIES);
            return { success: true, data: { available: components }, message: `Available components: ${components.join(', ')}` };
        }
        // Normalize query — try exact match first, then cc. prefix
        let normalized = query;
        let component = COMPONENT_PROPERTIES[normalized];
        if (!component && !query.includes('.')) {
            normalized = `cc.${query}`;
            component = COMPONENT_PROPERTIES[normalized];
        }
        if (!component) {
            const suggestions = Object.keys(COMPONENT_PROPERTIES).filter(k => k.toLowerCase().includes(query.toLowerCase()));
            return {
                success: false,
                error: `Component "${query}" not found in knowledge base.`,
                instruction: suggestions.length > 0
                    ? `Did you mean: ${suggestions.join(', ')}?`
                    : `Available: ${Object.keys(COMPONENT_PROPERTIES).join(', ')}`
            };
        }
        return {
            success: true,
            data: component,
            message: `Properties for ${normalized}: ${Object.keys(component.properties).join(', ')}`
        };
    }
    async getToolGuideResponse(query) {
        // Level 1: No query → return tool index
        if (!query || query.trim() === '') {
            const index = (0, tool_guides_1.getToolIndex)();
            return {
                success: true,
                data: index,
                message: `Tool guide index. Use query "toolName" for overview or "toolName.actionName" for details.`
            };
        }
        const parts = query.split('.');
        const toolName = parts[0];
        const actionName = parts[1];
        // Level 3: tool.action → return action detail
        if (actionName) {
            const action = (0, tool_guides_1.getActionGuide)(toolName, actionName);
            if (!action) {
                const actions = (0, tool_guides_1.getActionNames)(toolName);
                if (!actions) {
                    return {
                        success: false,
                        error: `Unknown tool "${toolName}".`,
                        instruction: `Available tools: ${(0, tool_guides_1.getToolNames)().join(', ')}`
                    };
                }
                return {
                    success: false,
                    error: `Unknown action "${actionName}" in tool "${toolName}".`,
                    instruction: `Available actions: ${actions.join(', ')}`
                };
            }
            return {
                success: true,
                data: action,
                message: `Guide for ${toolName}.${actionName}: ${action.desc}`
            };
        }
        // Level 2: tool only → return tool overview
        const overview = (0, tool_guides_1.getToolGuide)(toolName);
        if (!overview) {
            return {
                success: false,
                error: `Unknown tool "${toolName}".`,
                instruction: `Available tools: ${(0, tool_guides_1.getToolNames)().join(', ')}`
            };
        }
        return {
            success: true,
            data: overview,
            message: `Tool "${toolName}": ${overview.desc}. Actions: ${Object.keys(overview.actions || {}).join(', ')}`
        };
    }
    getKnowledgeEntry(data, label, query) {
        if (!query) {
            const keys = Object.keys(data);
            return { success: true, data: { available: keys }, message: `Available ${label}s: ${keys.join(', ')}` };
        }
        const key = query.toLowerCase().replace(/[\s-]+/g, '_');
        const entry = data[key];
        if (!entry) {
            const suggestions = Object.keys(data).filter(k => k.includes(key) || key.split('_').some(w => w.length > 2 && k.includes(w)));
            return {
                success: false,
                error: `${label} "${query}" not found.`,
                instruction: suggestions.length > 0
                    ? `Did you mean: ${suggestions.join(', ')}?`
                    : `Available: ${Object.keys(data).join(', ')}`
            };
        }
        // Build message from available fields
        const msg = entry.description || '';
        const detail = entry.structure ? `\n${entry.structure.join('\n')}` : '';
        return { success: true, data: entry, message: `${msg}${detail}` };
    }
}
exports.KnowledgeHandler = KnowledgeHandler;
