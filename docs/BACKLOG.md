# Backlog

Things agreed and deliberately not built yet, with enough detail that picking
one up does not mean rediscovering the decision.

**In progress, not in this list:** motion design for the sections behind the
monitor. About and Experience are built; montage, case studies and contact are next. That is the current work and it is written up in
full under "Next up" in `START-HERE.md`.

## 1. Mobile, at 9:16

**Re-confirmed by Kemal (session 4, testing on his phone):** regenerate the
two main scenes on Higgsfield for mobile. Parked here until he says go;
`get_cost` first and quote it.

Kemal is rationing Higgsfield credits for this, so it comes before anything
else that generates. The desktop clips are 16:9 and are shown letterboxed on a
phone, because covering a portrait viewport crops to about 26% of the frame
width and the walk pans right out of that slice. Regenerating at 9:16 is the
real fix and retires the `max-aspect-ratio: 1/1` media query.

**Three clips, and the middle one is deliberately simpler than its desktop
twin:**

| clip | what happens |
|---|---|
| wave | Standing, smiles, one quick wave. Nova at his feet. Props behind him. |
| idle | The same framing, holding, loopable. |
| take | **He pulls out his phone**, and the camera pushes into the phone. |

The take is the important change. On desktop he walks across the studio to a
desk, sits, the cat settles on the tower, and the camera pushes into the
monitor. That sequence cost seven generations and never fully landed. On
mobile there is no walk, no desk, no sitting, no cat to place and no monitor
arm: he stands still and takes out a phone. One beat instead of five, which
is the whole reason it should work.

The player needs no changes in principle. `CLIPS` gains a portrait set and the
existing `max-aspect-ratio` query picks it; the push-in keyframe needs its own
translate, since it re-centres an off-axis panel and the phone will not be in
the same place as the monitor.

## 2. The character meshes — after mobile

The static mesh was removed from the site. Commit `7818298` ("Put the skater
on the ramp") has the scene code, the GLB, the vendored three.js and
`tools/shrink-glb.js`; `git show 7818298:tools/shrink-glb.js` gets any of them
back. What it proved:

- `image_to_3d` returns a genuinely good likeness at 12000 triangles.
- `SKATER.yaw = Math.PI / 2` is the profile travelling right.
- The texture is the whole payload. 3.66MB of 2048px JPEG on a figure that
  renders 130px tall; `tools/shrink-glb.js` took the file from 4.29MB to
  0.91MB with no visible difference.
- **It has no skeleton.** `animations: 0`, `skins: 0`, no JOINTS or WEIGHTS.
  One rigid pose. Rolling, a manual, a tail scrape and a 180 all work because
  they are whole-body moves. A kickflip, a pop, a catch and stepping off do
  not, because there are no joints to bend.

**The generation that changes that:** him with **no board**, in an **A-pose**
(`pose_mode: 'a-pose'`, which the model documents as the one to use with
rigging), `enable_rigging: true`. Bones are then driven from code, which is
the only route to a kickflip, because the clip library has **no skate
animations at all** — its groups are WalkAndRun, BodyMovements, DailyActions,
Dancing and Fighting, and a search for "skate" returns nothing. The board
becomes procedural geometry: free, silver without a chrome texture, and
spinnable on its own.

**Cost, measured not estimated:** 35 credits for a rigged textured mesh
(`multi_image_to_3d` is the same 35 and takes 2 to 4 views, which gives the
auto-rigger better geometry to work with), plus 2 for a batch of four source
images. So 37 if it works first time. Budget two or three attempts: auto-rig
quality on a stylised cartoon in baggy pyjamas is the unknown, and bad weights
show as pinching at the hips and knees.

`Big_Wave_Hello` is clip id 28 and is a real rigged animation, so the contact
section's goodbye can be done properly whenever the rigging route is taken.

## 3. The contact section

The bottom of the page is currently a line of type and an email address, which
is a placeholder, not a design. It wants a real contact form and Kemal has said
explicitly that it should not be a basic one. He is finding a reference; build
nothing until it arrives, because "not basic" without a picture is an invitation
to invent something and be wrong about it, which is exactly what happened with
the About block.

What is already in place to build on: the goodbye clip slot (`#byeStage`) is
wired and empty, and `Big_Wave_Hello` is a real rigged animation clip if the
mesh route is ever taken, so the character can wave you out of the page the way
he waves you in.

## 4. Smaller, still open

- **Character scenes (Kemal's idea, not started).** Experience: him as an
  explorer on a tiny plane, Charlie Brown scale (body bigger than the plane),
  the plane looping behind and in front of the section and exiting as it is
  reached. Work: chef hat, a pan, food flying through the air and landing in it,
  timed to the flip. Currently building: him operating a crane, the Alexandria
  and Tokiwa images as the crates it carries. Approach: separate transparent
  pieces (character pose or rigged mesh, pan, food, plane, crane, crates)
  animated in code with GSAP, no video. Needs new Higgsfield generations
  (credits: `get_cost` first, quote it, and he must say go). The container
  cannot see generated images, so he has to paste results back.

- **Case study layout.** Kemal floated trying something other than three
  cards stacked ("just a future thought"). No direction yet.
- **The walk is still the weak spot.** Session 4 removed the CSS filter,
  paused the idle loop's leftover decoder and the button's SVG animation
  during the take. None of that could be watched from the container (headless
  Chromium has no H.264). What is left: the walk is a **24fps** re-render, and
  24 does not divide a 60Hz screen evenly, so camera pans judder (30fps
  divides evenly; 120Hz screens are fine). Real fixes: regenerate the walk at
  30fps or higher (fold into the 9:16 regeneration), or interpolate it to 60fps
  with ffmpeg `minterpolate` (needs the file, which the container cannot fetch
  from the Higgsfield CDN; Kemal can drop it into the chat). Also still open:
  the clips are served from the CDN, not `media/`.
- **Commit the four hero clips** into `media/`. The live site is being served
  from the Higgsfield CDN through the fallback map, which lasts only as long as
  the generations do. Kemal can drop the files into the chat.
- **The prop arrows** still need work. Kemal's coordinates are in and correct;
  the geometry of the curl is what he is unhappy with.
- ~~Real social URLs~~ done: Instagram, LinkedIn, X and email, in the studio and under the contact form.
- **CTA copy:** settled on "Come on in".
- **The agency's name.** The experience list says "Own agency" because there is
  no name to put there yet.
- **Case study content.** Four image blocks with placeholder gradients. They
  need the real shots. There is deliberately no title or caption on them: in
  the reference the work carries its own name inside the picture.
- **The montage** is a grey placeholder. It needs the real reel.

## Hiring refresh (Dec 2026), open items
- Drop `Kemal_Rahman_Resume.pdf` at the repo root. The hero button, contact link, side rail and phone menu all point at it.
- Fill or delete the `TODO` boxes on the three case-study pages (one outcome each, Loco research line).
- The contact form still posts to the old FormSubmit address; the page shows Kemalsmain@gmail.com. Switching the form means re-confirming the FormSubmit activation email.
- Pricing page lives on another branch; rules for it are in CLAUDE.md.
