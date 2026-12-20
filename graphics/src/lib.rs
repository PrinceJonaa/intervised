use wasm_bindgen::prelude::*;
use wgpu::*;
#[wasm_bindgen]
pub struct Scene {
    surface: Surface<'static>,
    device: Device,
    queue: Queue,
    config: SurfaceConfiguration,
    pipeline: RenderPipeline,
    params: Buffer,
    group: BindGroup,
}
#[wasm_bindgen]
pub async fn mount(canvas: web_sys::HtmlCanvasElement) -> Result<Scene, JsValue> {
    let instance = Instance::new(&InstanceDescriptor {
        backends: Backends::BROWSER_WEBGPU,
        ..Default::default()
    });
    let surface = instance
        .create_surface(SurfaceTarget::Canvas(canvas))
        .map_err(|_| "surface")?;
    let adapter = instance
        .request_adapter(&RequestAdapterOptions {
            power_preference: PowerPreference::LowPower,
            compatible_surface: Some(&surface),
            force_fallback_adapter: false,
        })
        .await
        .ok_or("adapter")?;
    let (device, queue) = adapter
        .request_device(&DeviceDescriptor::default(), None)
        .await
        .map_err(|_| "device")?;
    let config = surface.get_default_config(&adapter, 1, 1).ok_or("format")?;
    let shader = device.create_shader_module(ShaderModuleDescriptor {
        label: Some("Intervised light"),
        source: ShaderSource::Wgsl(include_str!("light.wgsl").into()),
    });
    let pipeline = device.create_render_pipeline(&RenderPipelineDescriptor {
        label: None,
        layout: None,
        vertex: VertexState {
            module: &shader,
            entry_point: Some("vertex"),
            buffers: &[],
            compilation_options: Default::default(),
        },
        fragment: Some(FragmentState {
            module: &shader,
            entry_point: Some("light"),
            targets: &[Some(config.format.into())],
            compilation_options: Default::default(),
        }),
        primitive: Default::default(),
        depth_stencil: None,
        multisample: Default::default(),
        multiview: None,
        cache: None,
    });
    let params = device.create_buffer(&BufferDescriptor {
        label: None,
        size: 16,
        usage: BufferUsages::UNIFORM | BufferUsages::COPY_DST,
        mapped_at_creation: false,
    });
    let group = device.create_bind_group(&BindGroupDescriptor {
        label: None,
        layout: &pipeline.get_bind_group_layout(0),
        entries: &[BindGroupEntry {
            binding: 0,
            resource: params.as_entire_binding(),
        }],
    });
    Ok(Scene {
        surface,
        device,
        queue,
        config,
        pipeline,
        params,
        group,
    })
}
#[wasm_bindgen]
impl Scene {
    pub fn resize(&mut self, width: u32, height: u32) {
        self.config.width = width.max(1);
        self.config.height = height.max(1);
        self.surface.configure(&self.device, &self.config);
    }
    pub fn draw(&self, time: f32, x: f32, y: f32, energy: f32) -> bool {
        let Ok(frame) = self.surface.get_current_texture() else {
            return false;
        };
        let view = frame.texture.create_view(&TextureViewDescriptor::default());
        let mut bytes = [0u8; 16];
        for (slot, value) in bytes.chunks_exact_mut(4).zip([time, x, y, energy]) {
            slot.copy_from_slice(&value.to_le_bytes());
        }
        self.queue.write_buffer(&self.params, 0, &bytes);
        let mut encoder = self
            .device
            .create_command_encoder(&CommandEncoderDescriptor::default());
        {
            let mut pass = encoder.begin_render_pass(&RenderPassDescriptor {
                label: None,
                color_attachments: &[Some(RenderPassColorAttachment {
                    view: &view,
                    resolve_target: None,
                    ops: Operations {
                        load: LoadOp::Clear(Color::BLACK),
                        store: StoreOp::Store,
                    },
                })],
                ..Default::default()
            });
            pass.set_pipeline(&self.pipeline);
            pass.set_bind_group(0, &self.group, &[]);
            pass.draw(0..3, 0..1);
        }
        self.queue.submit(Some(encoder.finish()));
        frame.present();
        true
    }
}
impl Drop for Scene {
    fn drop(&mut self) {
        self.device.destroy();
    }
}
