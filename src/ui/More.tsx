/**
 * The summary of a folded block (plan A36, assumption A12): "Więcej" while folded, "Zwiń" once
 * open - the two words cross-fade in one place, the hidden one is also hidden from a screen reader
 * (which hears "expanded" / "collapsed" from the <details> itself).
 */
export default function More() {
  return (
    <summary className="more">
      <span className="more__words">
        <span className="more__open">Więcej</span>
        <span className="more__close">Zwiń</span>
      </span>
    </summary>
  );
}
