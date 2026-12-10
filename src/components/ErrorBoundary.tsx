/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, ErrorInfo, ReactNode } from 'react';
import { clearSavedGameState } from '../engine/storage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado durante a execução do jogo.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Apoteose Manager] Erro capturado na interface:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = async () => {
    try {
      await clearSavedGameState();
    } catch {
      // ignora erro de limpeza caso storage esteja bloqueado
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] items-center justify-center bg-[#090B10] px-4 py-8 text-[#F1EFEA]">
          <div className="w-full max-w-md rounded-2xl border border-[#252B3B] bg-[#10131B] p-6 shadow-2xl space-y-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
              Apoteose Manager
            </div>
            <h1 className="font-display text-xl font-semibold text-[#F7F5F0]">
              Ocorreu um imprevisto na tela
            </h1>
            <p className="text-xs leading-relaxed text-[#98A0B3]">
              Seu navegador encontrou um erro ao renderizar esta tela. Você pode recarregar o jogo
              imediatamente ou restaurar os dados salvos caso o problema persista.
            </p>
            {this.state.errorMessage && (
              <div className="rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 font-mono text-[11px] text-[#C6CBD6] break-words">
                {this.state.errorMessage}
              </div>
            )}
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="min-h-[40px] flex-1 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#090B10] hover:bg-[#E4C252] cursor-pointer"
              >
                Recarregar Jogo
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="min-h-[40px] rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20 cursor-pointer"
              >
                Limpar Save Corrompido
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
