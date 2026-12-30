---
name: nano-banana-skill
description: Nano Banana skill，使用 nananobanana.cn 生成图片、视频和音频，处理视频，报价、上传、审核、查询结果或按明确坐标写回画布。适用于家装 Image 2.6 1K 渲染。
---
# Nano Banana skill
只用 https://www.nananobanana.cn/api/skills/ 下的相对路径。用 Node 18+ 导入 scripts/api.mjs，调用 api(path,body) 无 body 为 GET，有则 POST。只从宿主或临时环境 BANANA_SKILLS_API_KEY 读取无 Bearer 前缀的密钥，不回显、不写文件或命令参数。租户由密钥确定，不询问或拼接租户 ID，不探测后台、供应商、内部模型或其他接口。禁止跳转、关闭 TLS 或更换域名。唯一外部请求为预签名 PUT。

安装验证只运行 node scripts/check-models.mjs。只在 HTTP 2xx、success=true 且 image/video/audio 均数组时汇报数量，不能宣称生成通过。外网受限向宿主申请仅放行该域名，获准重试同一 GET 一次，否则说明已安装，在线验证待完成。缺 Node 或 DNS、代理、超时等连接错误时以系统 curl（Windows curl.exe）继承代理，禁止重定向，30 秒，同一 GET 重试一次，鉴权头通过标准输入传递，校验条件相同。401/403 查权限，invalid_skill_key 或 skill_key_revoked 提示重置，429 限流，5xx 服务异常，跳转、非 JSON 或结构错查域名及网关。只报告脱敏错误。

每次实际生成前 GET models，核对三类数组、name、supportedModes、capability、entitlement 及 video[].modes、detailUrl、mediaInputReview。model 仅用返回的 name 或明确 id。model_package_required 重新选择有权限的模型，用户指定型号不可静默替换。家装成图必须 Image 2.6 1K，不可用即暂停。提交前按类型用完整最终请求重新 POST images/quote、videos/quote 或 audio/quote，报告 billing.total_points，kind=prepaid 提示预扣后可能按时长结算。报价不建任务不扣费，skills_quote_unavailable、缺值或不可用明确价格未知，不用 pointsCost 或基础价替代。

## 素材和调度
调用 upload(file,content_type) 用真实文件名、类型、字节数、media_type（image/video/audio）POST uploads/presign，按 upload.headers 向 upload.upload_url PUT 原始字节，不带 Skills 鉴权、JSON、base64 或 multipart。仅 2xx 后使用 upload.asset_url。签名链接会过期，禁止传给模型。上传不代表过审。
- POST generate 文生图只传 model、prompt，可选 ratio、size、space_type。图生图增加 input 数组，放一个或多个 asset_url，禁止本地路径。
- POST videos/process 处理现有视频，传 operation（upscale、depth、subtitle-erase）、video_url、每次操作唯一且重试复用的 idempotency_key。仅 upscale 可给 resolution（720p/1080p/2k/4k，默认 1080p）。深度和去字幕沿用租户配置。去字幕仅全片 subtitle_all_area，不传 mode、clips、detectRect 或选区。不问生成模型或时长，由服务端测时并按工具栏计费。
- POST audio/generate，audio 模型 capability 必须完全匹配。voice_design 用 prompt 和 style，voice_clone 用 prompt 和 reference_audio_url 或 reference_assets，tts 用 prompt 配 voice_id 或 reference_audio_url 二选一，后者可加 reference_audio_text。明确指定 Suno v5.5 时选 music、entitlement.usable=true 且 supportedModes 匹配的模型，传 model 和 capability=music。custom 加 title、prompt 歌词、tags 曲风人声，single 加 description，可加 title 和布尔 make_instrumental。报价和提交请求一致，交付全部版本。
- 只有用户明确提供 workflow_id 和 node_id 才能附加 canvas_writeback 或独立 POST canvas/writeback 写回指定已有节点，不猜坐标。

## 视频必经流程
1. 未指定模型先列出本次可用视频模型并询问。模型、resolution、duration 秒缺哪项问哪项，等用户回答，禁止套默认、示例或第一个模型。每次选定后重新 GET 同域 detailUrl 或 models/video/{URL编码的name}，仅用 available=true 的模式。依 modes[].inputSchema、media、mediaInputReview、promptRequirement 和 example 检查参数。固定值、自动时长 -1 说明并确认。用 mode，不用 video_mode，禁止顶层 media_type 和 schema 外字段。
2. Seedance 六种模式按实际开放选择 text2video、image2video_first、image2video_first_last（首尾顺序）、multimodal_ref、video_edit、video_extend（后两种必须有参考视频）。2.5 编辑核对 duration=-1 和 aspect_ratio=adaptive，多模态按最新范围。Kling v3 Omni、RunningHub 的 first_last_frame、image_audio 按各自详情。仅明确无素材的纯文字可直接 POST videos/generate，传 model、mode、prompt 和允许的参数。
3. 所有参考视频生成含 Seedance 2.0、2.5 及历史渠道，参数确认后按模式看 requirement、available、endpoint、referenceScheme。imageInputReview 仅旧兼容。matchingChannels 为空、审核配置缺失或 skills_media_review_unavailable 就停止，不推测免审或探测。服务器锁定渠道，不切渠道。首次可用可访问 HTTPS 地址，本地先上传。将源地址原序放 images、videos、audios，三类均审核。用同模式完整请求调用 review(body,scheme)，POST videos/review 不建任务。
4. 必须 HTTP 2xx、success=true、status=ready，每项 assets.images/videos/audios 的 source_url 对应源地址、status=approved、asset_uri 非空且未过期，核对 expires_at。通常 asset://，仅专用人脸按 referenceScheme 用 face:。核对 generation_request 的顺序、模型、模式、参数和引用，严禁拼接引用或换回源地址。重新报价后原样 POST 返回的 generation_request 到同域 generation_endpoint（仅 videos/generate）。服务端复核用户、租户、渠道、类型、时效与状态。
5. 401/403、系统错误、拒绝、超时、未 ready、缺字段均停止生成，保留源地址，按 reason、mediaType、assetIndex、recovery 报告。审核处理中或超时用同一源再次 review，引用失效用 source_url 重审，无任务 ID 不轮询。严禁旧版直传、改兼容字段或转码绕过内容拒绝。
6. 仅 skills_*_review_failed 且 reason=unsupported_media_format 或 InvalidParameter.FormatUnsupported / Unsupported media format 走格式恢复。即使旧地址是 CDN 也取原始素材字节重新 presign 和 PUT，核准真实 MIME、后缀、size，只用新地址审核。仍格式错误查编码、封装、上传响应，必要时另存 H.264、yuv420p、AAC、faststart 的 MP4，不覆盖原件，再上传审核一次。上传不转码，转码不保证通过，仍失败报告原错并停止。

## 结果轮询
保存 task_id 或 skill_task_id 后运行 node scripts/poll.mjs 任务ID。仅读 response.task.status、result_urls、error。顶层成功不代表完成。stderr 每轮 t=Ns status=xxx，stdout 仅最终结果。completed 立即返回全部地址，failed、cancelled、timeout 等终态立即返回 _error 和原 task。仅 pending、queued、submitted、processing、running、settling 继续。缺失、未知、空或非 JSON 记 unknown，连续三次含首次返回 unrecognized_task_status 和原响应前 1000 字符，识别后清零。HTTP、网络或 success=false 立即报错。总限十分钟，单次最多30秒，间隔5秒，均限剩余时间。超时返回 poll_timeout。失败保留 ID，不推断已取消，不自动重提。
