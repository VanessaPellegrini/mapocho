use bevy_math::Vec3;
use wasm_bindgen::prelude::*;

/// Local grid, north at the top. Horizontal coordinates are measured in pixels.
#[wasm_bindgen]
pub fn relief(samples: &[i16], width: usize) -> Result<Vec<f32>, String> {
    if width < 2 || samples.len() < width || !samples.len().is_multiple_of(width) {
        return Err("Invalid terrain grid".into());
    }
    let height = samples.len() / width;
    let mut vertices = Vec::with_capacity(samples.len() * 4);
    let sun = Vec3::new(-0.55, -0.55, 0.63).normalize();
    for (index, &z) in samples.iter().enumerate() {
        let (x, y) = (index % width, index / width);
        let dx = samples[y * width + (x + 1).min(width - 1)] as f32
            - samples[y * width + x.saturating_sub(1)] as f32;
        let dy = samples[(y + 1).min(height - 1) * width + x] as f32
            - samples[y.saturating_sub(1) * width + x] as f32;
        let illumination = Vec3::new(-dx, -dy, 180.).normalize().dot(sun);
        vertices.extend([x as f32, y as f32, z as f32, illumination]);
    }
    Ok(vertices)
}
