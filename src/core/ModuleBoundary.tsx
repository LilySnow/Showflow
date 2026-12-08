// Keeps a module's buttons, panels and editors from taking the operator window
// down when they crash: the rest of Showflow keeps working.
import { Component, type ReactNode } from 'react';

interface Props {
  module: string;
  children: ReactNode;
}

export class ModuleBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(`[${this.props.module}] crashed`, error);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="module-error">
          The {this.props.module} module had a problem: {this.state.error.message}{' '}
          <button className="link" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
