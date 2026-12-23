using Core.DTOs;
using Core.IRepository;
using Core.IService;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Service
{
    public class CommentService : ICommentService
    {
        private readonly ICommentRepository _commentRepository;
        public CommentService(ICommentRepository commentRepository)
        {
            _commentRepository = commentRepository;
        }
        public async Task<IEnumerable<CommentListDTO>> CommentLIST(int? movieID = null)
        {
            return await _commentRepository.CommentLIST(movieID);
        }
        public async Task<ResultDTO> CommentSAVE(int commentID, int userID, int movieID, string commentTitle, string comment)
        {
            return await _commentRepository.CommentSAVE(commentID, userID, movieID, commentTitle, comment);
        }
        public async Task<ResultDTO> CommentDELETE(int commentID, int ActiveUserID)
        {
            return await _commentRepository.CommentDELETE(commentID, ActiveUserID);
        }
    }
}
