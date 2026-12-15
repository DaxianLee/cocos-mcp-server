# vberAI · Cocos MCP

[简体中文](../README.md) · [English](../README.EN.md)

使用 `tools/list` 查看当前项目启用的工具和参数。下表列出完整目录，点击工具名可查看对应的实现。

Use `tools/list` for the enabled tools and their input schemas. Each tool name below links to its implementation.

| Tool | Group | Inputs |
| --- | --- | ---: |
| [`cocos_scene`](../source/tools/cocos/handlers/scene-handler.ts) | 场景 · Scenes | 24 |
| [`cocos_node`](../source/tools/cocos/handlers/node-handler.ts) | 节点 · Nodes | 18 |
| [`cocos_component`](../source/tools/cocos/handlers/component-handler.ts) | 组件 · Components | 8 |
| [`cocos_prefab`](../source/tools/cocos/handlers/prefab-handler.ts) | 预制体 · Prefabs | 13 |
| [`cocos_asset`](../source/tools/cocos/handlers/asset-handler.ts) | 资源 · Assets | 21 |
| [`cocos_editor`](../source/tools/cocos/handlers/editor-handler.ts) | 编辑器 · Editor | 34 |
| [`cocos_view`](../source/tools/cocos/handlers/view-handler.ts) | 视图 · Viewport | 32 |
| [`cocos_composite`](../source/tools/cocos/handlers/composite-handler.ts) | 批量操作 · Batch operations | 10 |
| [`cocos_knowledge`](../source/tools/cocos/handlers/knowledge-handler.ts) | 知识库 · Knowledge | 8 |
| [`cocos_validate`](../source/tools/cocos/handlers/validate-handler.ts) | 检查 · Validation | 3 |
| [`cocos_template`](../source/tools/cocos/handlers/template-handler.ts) | 模板 · Templates | 2 |
| [`cocos_capture`](../source/tools/cocos/handlers/capture-handler.ts) | 快照与截图 · Capture | 3 |
| [`cocos_builder`](../source/tools/cocos/handlers/builder-handler.ts) | 层级构建 · Hierarchy builder | 1 |
| [`cocos_animation`](../source/tools/cocos/handlers/animation-handler.ts) | 动画 · Animation | 39 |
| [`cocos_spine`](../source/tools/cocos/handlers/spine-handler.ts) | Spine | 9 |
| [`cocos_label`](../source/tools/cocos/handlers/font-handler.ts) | 文本与字体 · Labels and fonts | 9 |

## cocos_scene

**`action`** · 场景 · Scenes

`get_info` · `list` · `open` · `save` · `create` · `close` · `hierarchy` · `is_ready` · `is_dirty` · `snapshot` · `snapshot_abort` · `undo_begin` · `undo_end` · `undo_cancel` · `execute_method` · `execute_script` · `soft_reload` · `list_classes` · `list_components` · `check_script` · `find_nodes_by_asset` · `restore_prefab` · `query_mode` · `validate_scene`

## cocos_node

**`action`** · 节点 · Nodes

`find` · `info` · `list` · `tree` · `create` · `delete` · `modify` · `move` · `reorder` · `duplicate` · `copy` · `paste` · `cut` · `mount_script` · `remove_script` · `reset` · `detect_type` · `batch_modify`

## cocos_component

**`action`** · 组件 · Components

`add` · `remove` · `list` · `info` · `set_property` · `available_types` · `click_event` · `batch_click_event`

## cocos_prefab

**`action`** · 预制体 · Prefabs

`list` · `info` · `validate` · `create` · `delete` · `instantiate` · `unlink` · `apply` · `revert` · `edit_enter` · `edit_save` · `edit_exit` · `edit_test`

## cocos_asset

**`action`** · 资源 · Assets

`query_info` · `search` · `find_by_name` · `details` · `create` · `copy` · `move` · `delete` · `save` · `reimport` · `import` · `import_folder` · `set_image_import_type` · `set_image_sprite_frame` · `refresh` · `dependencies` · `manifest` · `check_ready` · `query_path` · `query_uuid` · `query_url`

## cocos_editor

**`action`** · 编辑器 · Editor

`project_info` · `project_settings` · `run` · `stop` · `refresh_preview` · `build` · `build_settings` · `open_build_panel` · `builder_status` · `start_preview` · `stop_preview` · `console_logs` · `console_clear` · `log_read` · `log_search` · `log_info` · `mcp_log_read` · `mcp_log_clear` · `editor_info` · `performance` · `pref_open` · `pref_get` · `pref_set` · `pref_reset` · `pref_all` · `pref_categories` · `pref_search` · `pref_export` · `server_ips` · `server_port` · `server_status` · `server_test` · `server_interfaces` · `reload`

## cocos_view

**`action`** · 视图 · Viewport

`gizmo_tool` · `gizmo_tool_query` · `gizmo_pivot` · `gizmo_pivot_query` · `gizmo_coordinate` · `gizmo_coordinate_query` · `gizmo_view_mode` · `mode_2d_3d` · `mode_query` · `grid_set` · `grid_query` · `icon_3d_mode` · `icon_3d_query` · `icon_size` · `icon_size_query` · `camera_focus` · `camera_align_view` · `camera_align_node` · `status` · `reset_view` · `ref_add` · `ref_remove` · `ref_switch` · `ref_clear` · `ref_config` · `ref_current` · `ref_list` · `ref_position` · `ref_scale` · `ref_opacity` · `ref_data` · `ref_refresh`

## cocos_composite

**`action`** · 批量操作 · Batch operations

`create_button` · `create_label` · `create_image` · `create_ui` · `mount_and_bind` · `setup_widget` · `batch` · `batch_create_button` · `batch_create_label` · `batch_create_image`

## cocos_knowledge

**`topic`** · 知识库 · Knowledge

`component_properties` · `ui_design_rules` · `layout_patterns` · `widget_strategy` · `node_structure` · `animation_patterns` · `best_practices` · `tool_guide`

## cocos_validate

**`action`** · 检查 · Validation

`layout` · `references` · `hierarchy`

## cocos_template

**`action`** · 模板 · Templates

`list` · `apply`

## cocos_capture

**`action`** · 快照与截图 · Capture

`scene_snapshot` · `node_snapshot` · `screenshot`

## cocos_builder

**`action`** · 层级构建 · Hierarchy builder

`build`

## cocos_animation

**`action`** · 动画 · Animation

`play` · `pause` · `resume` · `stop` · `change_sample` · `change_speed` · `change_wrap_mode` · `create_prop` · `remove_prop` · `create_key` · `update_key` · `remove_key` · `move_keys` · `copy_keys_to` · `spacing_keys` · `clear_keys` · `modify_curve` · `add_event` · `delete_event` · `update_event` · `move_events` · `copy_events_to` · `remove_node` · `change_node_path` · `query_clips_info` · `query_clip` · `query_clip_dump` · `query_value_at_frame` · `query_properties` · `query_state` · `query_edit_info` · `enter_edit` · `exit_edit` · `save_clip` · `create_clip` · `batch` · `batch_file` · `preset_list` · `preset`

## cocos_spine

**`action`** · Spine

`info` · `list_animations` · `list_skins` · `set_animation` · `set_skin` · `set_property` · `set_data` · `add_socket` · `remove_socket`

## cocos_label

**`action`** · 文本与字体 · Labels and fonts

`info` · `list` · `set_text` · `set_font` · `set_style` · `set_outline` · `set_shadow` · `batch_set_font` · `batch_set_style`
