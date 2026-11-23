# Generates the photo source images for After Hours with SDXL.
import sys, torch
from diffusers import StableDiffusionXLPipeline

out = sys.argv[1]
P = "harsh on-camera flash at night, amateur 2004 digital camera photo, slightly blurry, jpeg artifacts"
B = "standing straight facing the camera, symmetrical front view, arms hanging at sides, whole body visible head to feet, plain dark grey concrete wall background"
TX = "flat frontal close-up texture photo, fills the whole frame, evenly lit by camera flash"
JOBS = [
  ("cultist", 768, 1344, f"full body photo of a man wearing a dark red hooded cult robe, hood up, face hidden in black shadow, {B}, {P}"),
  ("acolyte", 768, 1344, f"full body photo of a tall thin person in a long black robe wearing a pale goat skull mask with horns, {B}, {P}"),
  ("brute", 768, 1344, f"full body photo of a huge muscular horned demon with dark red skin, practical effects creature suit from a horror film, {B}, {P}"),
  ("imp", 1024, 1024, f"full body photo of a small ugly red imp demon puppet with yellow eyes and little horns, practical effects, facing the camera, plain black background, {P}"),
  ("meph", 768, 1344, f"full body photo of Mephistopheles, a tall gaunt devil with crimson skin and long black horns, wearing a long black coat, theatrical makeup, {B}, {P}"),
  ("mephface", 1024, 1024, f"close-up front portrait photo of a devil with crimson skin, yellow eyes, black horns, sinister grin, theatrical makeup, black background, {P}"),
  ("wing", 1024, 1024, f"a dark red leathery bat wing membrane with veins, {TX}"),
  ("brick", 1024, 1024, f"old dirty dark red brick wall, {TX}"),
  ("stone", 1024, 1024, f"damp grey stone block cellar wall with moss stains, {TX}"),
  ("concrete", 1024, 1024, f"cracked wet concrete floor, {TX}"),
  ("roof", 1024, 1024, f"wet black tar roof with gravel and small puddles at night, top-down, {TX}"),
  ("flesh", 1024, 1024, f"wet dark green tentacle skin with pale suckers, macro, {TX}"),
  ("demonskin", 1024, 1024, f"dark red leathery reptile skin, macro, {TX}"),
  ("evilbooks", 1024, 1024, f"a bookshelf packed with old black and dark red leather occult books, straight-on frontal photo, {P}"),
  ("eye", 1024, 1024, f"macro photo of one huge yellow reptile eye with a vertical slit pupil, centered, surrounded by dark wet flesh, {P}"),
  ("can", 768, 1344, f"product photo of a tall plain white aluminium energy drink can with green claw scratch marks, front view, centered, black background, {P}"),
  ("gold", 1024, 1024, f"a heap of gold coins and jewels, {TX}"),
  ("skyline", 1344, 768, f"night city skyline in heavy rain seen from a rooftop, many lit windows, radio tower with red light, dark blue sky, {P}"),
  ("spellbook", 768, 1024, f"front cover of an old green leather-bound book of spells with a gold star emblem, straight-on, fills the frame, {P}"),
  ("velvet", 1024, 1024, f"dark purple velvet fabric with tiny embroidered silver stars, {TX}"),
  ("metal", 1024, 1024, f"rusty painted steel plate with rivets, {TX}"),
  ("redcloth", 1024, 1024, f"heavy dark red wool robe fabric with folds, {TX}"),
  ("blackcloth", 1024, 1024, f"heavy black wool robe fabric with folds, {TX}"),
  ("plaster", 1024, 1024, f"stained cream painted plaster wall, {TX}"),
  ("oldpaper", 768, 1024, f"a yellowed handwritten note page pinned to a board, straight-on, {P}"),
  ("stonealtar", 1024, 1024, f"carved dark stone altar surface with occult runes, {TX}"),
]
pipe = StableDiffusionXLPipeline.from_pretrained("stabilityai/stable-diffusion-xl-base-1.0", torch_dtype=torch.float16, variant="fp16", use_safetensors=True).to("cuda")
neg = "illustration, cartoon, anime, 3d render, painting, drawing, text, watermark, logo, frame, border, multiple people"
for i, (name, w, h, prompt) in enumerate(JOBS):
    img = pipe(prompt, negative_prompt=neg, width=w, height=h, num_inference_steps=30, guidance_scale=6.5,
               generator=torch.Generator("cuda").manual_seed(1000 + i)).images[0]
    img.save(f"{out}/{name}.png"); print("done", name, flush=True)
