import { ConnectButton } from "@rainbow-me/rainbowkit";
import { parseEther } from "viem";
import { useAccount, useSwitchChain } from "wagmi";
import walletArt from "./assets/red-packet-hero.jpg";
import { CHAIN, NETWORK_NAME } from "./chain";
import { CreatePacket } from "./CreatePacket";
import { formatAmount, shortAddress } from "./format";
import { Icon } from "./Icon";
import { PacketList } from "./PacketList";
import "./App.css";

// 页面主体：顶部导航、钱包卡片、发红包表单和红包列表
function App() {
  // 当前钱包的连接状态：账户地址、所在的链、是否已连接
  const { address, chainId, isConnected } = useAccount();
  // 切换网络，以及切换过程中的状态和错误
  const { switchChain, isPending: isSwitching, error: switchError } = useSwitchChain();
  // 已连接，但钱包所在的链和页面使用的链不一致
  const wrongNetwork = isConnected && chainId !== CHAIN.id;
  // 只有"已连接且网络正确"时才有值，下面用它判断能不能操作红包
  const user = isConnected && !wrongNetwork ? address : undefined;

  return (
    // ConnectButton.Custom：使用 RainbowKit 的连接功能，但按钮外观由自己写
    // 它提供了打开各种弹窗的函数：账户、网络、连接钱包
    <ConnectButton.Custom>
      {({ account, mounted, openAccountModal, openChainModal, openConnectModal }) => {
        // RainbowKit 给的余额是 ETH 字符串，先转回 wei，再统一格式化成最多 6 位小数
        const balance = user && account?.balanceFormatted !== undefined
          ? formatAmount(parseEther(account.balanceFormatted))
          : "—";
        // 钱包按钮的文字和点击后的操作，共三种情况：正常、网络不对、未连接
        const walletLabel = user ? "管理钱包" : wrongNetwork ? `切换到 ${CHAIN.name}` : "连接钱包";
        const walletAction = user
          ? openAccountModal
          : wrongNetwork
            ? () => switchChain({ chainId: CHAIN.id })
            : openConnectModal;

        return (
          <>
            {/* 顶部导航 */}
            <header className="site-header">
              <div className="shell topbar">
                <a className="brand" href="#">
                  <span className="brand-mark"><Icon name="packet" /></span>
                  <span>抢红包</span>
                </a>

                <nav className="site-nav" aria-label="页面导航">
                  <a href="#create">发红包</a>
                  <a href="#packets">红包列表</a>
                </nav>

                <div className="wallet-controls">
                  {/* 当前网络，连接钱包后可以点击切换 */}
                  {isConnected ? (
                    <button
                      className={wrongNetwork ? "network-pill network-warning" : "network-pill"}
                      type="button"
                      onClick={openChainModal}
                      aria-haspopup="dialog"
                      aria-label={wrongNetwork ? "网络不匹配，切换网络" : `${CHAIN.name}，切换网络`}
                    >
                      <span className="network-dot" aria-hidden="true" />
                      {wrongNetwork ? "网络不匹配" : CHAIN.name}
                      <Icon name="chevron" />
                    </button>
                  ) : (
                    <span className="network-pill">
                      <span className="network-dot" aria-hidden="true" />
                      {CHAIN.name}
                    </span>
                  )}

                  {/* 已连接时显示账户，未连接时显示连接按钮 */}
                  {user ? (
                    <button className="account-button" type="button" onClick={openAccountModal} aria-label="钱包账户" aria-haspopup="dialog" title={user} disabled={!openAccountModal}>
                      <span className={account?.hasPendingTransactions ? "account-avatar account-pending" : "account-avatar"}>
                        <Icon name="wallet" />
                      </span>
                      <span className="account-address">{shortAddress(user)}</span>
                      <Icon name="chevron" />
                    </button>
                  ) : !isConnected && (
                    <button className="primary connect-button" type="button" onClick={openConnectModal} aria-haspopup="dialog" disabled={!mounted || !openConnectModal}>
                      <Icon name="wallet" />
                      连接钱包
                    </button>
                  )}
                </div>
              </div>
            </header>

            <main className="shell page">
              <div className="page-heading">
                <h1>红包大厅</h1>
                <p>在 {NETWORK_NAME}发送和领取 ETH 红包。</p>
              </div>

              {/* 钱包卡片：显示余额 */}
              <section className="wallet-overview" aria-labelledby="wallet-title">
                <img src={walletArt} alt="" className="wallet-art" fetchPriority="high" />
                <div className="wallet-content">
                  <div className="wallet-title">
                    <span className="wallet-symbol"><Icon name="eth" /></span>
                    <h2 id="wallet-title">我的钱包</h2>
                  </div>
                  <p className="wallet-caption">ETH 余额</p>
                  <p className="wallet-balance">{balance} <span>ETH</span></p>
                  <button className="wallet-action" type="button" onClick={walletAction} disabled={!mounted || !walletAction || isSwitching}>
                    {isSwitching ? "正在切换网络" : walletLabel}
                    <Icon name="arrow" />
                  </button>
                  {wrongNetwork && switchError && (
                    <p className="wallet-error" role="alert">切换失败，请在钱包中选择 {NETWORK_NAME}。</p>
                  )}
                </div>
              </section>

              <div className="layout">
                {/* key 用账户地址，切换账户后表单会重置 */}
                <CreatePacket
                  key={address ?? "preview"}
                  enabled={user !== undefined}
                  walletLabel={isSwitching ? "正在切换网络" : walletLabel}
                  walletAction={walletAction}
                  walletPending={!mounted || isSwitching}
                />
                {/* 红包列表：钱包没准备好时，显示提示文字 */}
                <section id="packets" className="panel packet-panel" aria-labelledby="packet-list-title">
                  <div className="panel-heading">
                    <span className="panel-icon"><Icon name="grid" /></span>
                    <h2 id="packet-list-title">红包列表</h2>
                  </div>
                  {user ? <PacketList user={user} /> : (
                    <div className="list-state">
                      <span className="state-icon"><Icon name={wrongNetwork ? "switch" : "packet"} /></span>
                      <p className="state-title">{wrongNetwork ? "钱包网络不匹配" : "连接钱包后查看红包"}</p>
                      <p>{wrongNetwork ? `切换到 ${CHAIN.name} 后即可领取红包。` : "查看可领取的红包和已到账的记录。"}</p>
                    </div>
                  )}
                </section>
              </div>
            </main>
          </>
        );
      }}
    </ConnectButton.Custom>
  );
}

export default App;
