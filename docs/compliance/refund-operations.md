# Photo Text Editor 退款和合同撤回操作说明

供授权客服与发布负责人使用。站内申请只登记和出具回执，资金退款与订阅终止仍由授权人员处理。请勿把客户资料、回执、支付密钥或后台截图放入仓库。

## 发布前核对

- 确认拟定的首笔付款 7 天未用可退、自动续费 48 小时未用可申请审核，以及适用市场的经营者披露和消费者权利要求。不要用自愿政策限制法定权利。不要擅自填入私人地址或电话。
- 在 Cloudflare Email Routing 检查 support@phototexteditor.net 的规则、已验证目标和投递日志。经授权用受控邮箱做收信和回复测试，核对实际发件身份。MX 只证明域名有收件路由。站内有可保存回执，尚无自动邮件。上线前安排值班、可送达的确认渠道及账户关闭后的跟进方式。
- 先在隔离环境验证 D1 绑定和备份。初始化程序按表名补建 pte_requests、pte_review 和 pte_reductions，不会回填旧退款。复核历史冻结和未处理的争议。
- 在指定的共享香港 Stripe 账户核对本站已有的 https://phototexteditor.net/api/billing/webhook 和环境。保留原事件、版本、签名密钥及其他项目设置。仅在获准发布且代码可处理后，为本站目的地补齐 scripts/stripe-events.mjs 的事件。重点检查 refund.created、refund.updated、refund.failed、charge.dispute.updated、charge.dispute.closed 和 charge.dispute.funds_reinstated。已订阅全部事件时无需重复操作。
- 本地验证使用 npm run build:public、node tests/refund-pages.mjs、node tests/stripe.mjs 和 npm test。生产验证禁止用真实订单发起测试退款。

## 受理队列

使用授权 Google 账号进入 /admin#refunds。时间为 UTC。优先处理合同撤回和有时限的申请。没有邮件提醒，须主动检查队列。如需交叉核对，可在本站 D1 的授权只读控制台执行下列查询。

```sql
SELECT r.id AS receipt, r.order_id, o.sku, o.state AS order_state,
       r.kind, r.state AS request_state,
       datetime(r.period, 'unixepoch') AS period_utc,
       datetime(r.created, 'unixepoch') AS received_utc
FROM pte_requests AS r
JOIN pte_orders AS o ON o.id = r.order_id
WHERE r.state = 'received'
ORDER BY r.created, r.id;
```

1. 以回执编号登记负责人和处理记录。重复提交同一订单、账期、类型会返回原回执。不同类型可能涉及同一笔款项，按付款核对已有退款和争议，避免重复退款。
2. 从订单追溯本站客户、结账会话或订阅发票和具体付款。核对实际付款时间、币种、到账金额、已用积分、退款状态和剩余可退额。账期起点可能与扣款时间不同。不要仅凭邮箱或金额处理共享账户中的款项。
3. withdrawal 表示明确撤回声明。保留首次收到的时间和声明，及时确认收到，按适用规则审查终止、后续扣款和退款。refund 为一般退款，duplicate 为重复扣款，missing 为未到账，technical 为技术问题。无需客户提供完整卡号、验证码或原图。
4. 单独核实续费意愿。普通退款申请不会取消订阅。取消下期续订可通过 Manage billing 操作。处理获准退款后核对原支付方式的实际状态。部分退款按累计成功退款比例向下取整，优先扣减后续未用积分。全退冻结关联权益。核对异常冻结、失败退款和争议结果，勿手改余额。
5. 受理和拒绝只更新申请状态。确认全额退款会向 Stripe 提交真实请求。后台提交后经 Stripe 核实全额成功才显示已退款。提交超时、失败或部分退款时，在 Stripe 核对原付款和退款记录，切勿重复划款。用已验证的渠道告知处理结果，保留处理依据和送达记录。删除账户或无法登录时走人工核验流程。

相关参考 [Stripe 退款](https://docs.stripe.com/refunds)、[Cloudflare Email Routing](https://developers.cloudflare.com/email-routing/)、[欧盟远程销售指南](https://europa.eu/youreurope/business/selling-in-eu/selling-goods-services/ecommerce-distance-selling/index_en.htm) 和 [线上撤回条款](https://eur-lex.europa.eu/legal-content/en/TXT/?uri=CELEX%3A32023L2673)。
