# Power Method Visualizer

A minimal static web app that turns the Power Method into an animated canvas study. Repeated multiplication by a real 2x2 matrix carries the current vector toward the dominant eigenvector, with trails, live eigenvalue data and draggable initial vectors.

## Files

- `index.html` contains the static UI markup.
- `styles.css` defines the responsive dark interface.
- `script.js` contains the canvas renderer, eigenvalue calculations and Power Method animation.
- Equations in the explanation widget are rendered with MathJax from a CDN.

## How to Use

- Edit `A11`, `A12`, `A21` and `A22` to change the matrix entries directly.
- Use the speed slider to control iteration timing.
- Toggle eigenvector directions and trails or use Pause/Play to control playback.
- Drag on the graph to choose a new starting vector.
- Randomise the matrix or generate a new random normalised starting vector at any time.

The implemented iteration is:

```text
x_(k+1) = A x_k / ||A x_k||
```
