#if os(iOS) || os(macOS)
import SwiftUI

struct CommunityRatingLinks: View {
    let book: BookMetadata
    var showsHeading = true

    var body: some View {
        let ratings = (book.externalData ?? []).filter { $0.displayValue != nil }
        if !ratings.isEmpty {
            let identifiers = book.identifierList
            VStack(spacing: 4) {
                if showsHeading {
                    Text("Community ratings")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
                MetadataFlowLayout(spacing: 12, lineSpacing: 2) {
                    ForEach(ratings) { rating in
                        if let url = rating.resolvedURL(
                            identifiers: identifiers,
                            bookTitle: book.title,
                        ) {
                            Link(destination: url) { score(rating) }
                                .buttonStyle(.plain)
                        } else {
                            score(rating)
                        }
                    }
                }
            }
            .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func score(_ rating: CommunityRating) -> some View {
        let value = rating.displayValue ?? ""
        return HStack(spacing: 5) {
            switch rating.sourceName.lowercased() {
                case "audible", "audnexus":
                    Image("RatingAudible").resizable().scaledToFit().frame(width: 24)
                case "hardcover":
                    Image("RatingHardcover").resizable().scaledToFit().frame(width: 21)
                case "goodreads":
                    Text("g")
                        .font(.system(size: 19, design: .serif))
                        .offset(y: -4.3)
                        .foregroundStyle(Color(red: 0.22, green: 0.13, blue: 0.06))
                        .frame(width: 19, height: 19)
                        .background(
                            Color(red: 0.96, green: 0.93, blue: 0.86),
                            in: RoundedRectangle(cornerRadius: 4),
                        )
                default:
                    Text(rating.sourceName).font(.caption)
            }
            Text(value).font(.subheadline.weight(.semibold)).monospacedDigit()
        }
        .padding(.vertical, 4)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(rating.sourceName) \(value)")
        .help(rating.sourceName)
    }
}
#endif
